// A fake Sampul API and an injected test wallet for browser tests. The API keeps packets in memory and VERIFIES every
// signature the page makes (creator over Create, link key over Claim, recipient over Open) with the same EIP-712
// definitions the contract uses, so a page that signs the wrong thing fails here. Config shapes come from the real
// config files; addresses are synthetic.
import { readFileSync } from "node:fs";
import type { BrowserContext, Page, Route } from "@playwright/test";
import { getAddress, verifyTypedData, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { claimTypes, createTypes, domain, openTypes } from "../apps/api/src/eip712.js";

const read = (f: string) => JSON.parse(readFileSync(new URL(`../config/${f}`, import.meta.url), "utf8"));
const app = read("app.json");
const stocksFile = read("stocks.json");
const designsFile = read("designs.json");
const projectWallets = read("project-wallets.json");
const addr = (n: number): Address => getAddress(`0x${n.toString(16).padStart(40, "0")}`);
const PACKET = addr(0xabc);
const CHAIN = app.chainId as number;
const UNIT = 10n ** BigInt(stocksFile.decimals);

export const config = {
  name: app.name,
  url: app.url,
  chainId: CHAIN,
  chainName: app.chainName,
  explorer: app.explorer,
  rpc: null,
  limits: app.limits,
  decimals: stocksFile.decimals,
  packet: PACKET,
  deployBlock: 100,
  home: app.home,
  relay: true,
  device: app.device,
  stocks: stocksFile.stocks.map((s: object, i: number) => ({ ...s, address: addr(0x1000 + i) })),
  designs: designsFile.designs,
};

interface Stored {
  terms: Record<string, string | number>;
  message: string;
  opens: { recipient: Address; keepsakeId: string; tx: string }[];
}

export class FakeChain {
  packets = new Map<string, Stored>();
  nextKeepsake = 1000;
  errors: string[] = [];

  seed(id: string, terms: Record<string, string | number>, message: string) {
    this.packets.set(id, { terms, message, opens: [] });
  }

  view(id: string) {
    const p = this.packets.get(id);
    if (!p) return null;
    const share = config.stocks.find((s: { address: string }) => s.address === p.terms.share) as { ticker: string; symbol: string };
    const amount = BigInt(p.terms.amountPerSlot ?? 0);
    return {
      id,
      creator: p.terms.creator,
      demo: false,
      share: { address: p.terms.share, ticker: share.ticker, symbol: share.symbol },
      amountPerSlot: amount.toString(),
      amountPerSlotDisplay: (amount / UNIT).toString(),
      slots: Number(p.terms.slots),
      opened: p.opens.length,
      design: { index: Number(p.terms.design), id: null },
      sealedUntil: Number(p.terms.sealedUntil),
      expiresAt: Number(p.terms.expiresAt),
      reclaimed: false,
      claimSigner: p.terms.claimSigner,
      message: p.message,
      createdTx: `0x${"c".repeat(64)}`,
      opens: p.opens,
    };
  }

  album(who: string) {
    const w = who.toLowerCase();
    const entry = (id: string, p: Stored) => ({
      packetId: id,
      creator: p.terms.creator,
      demo: false,
      design: Number(p.terms.design),
      symbol: this.view(id)!.share.symbol,
      message: p.message,
      sealedUntil: Number(p.terms.sealedUntil),
      tx: `0x${"c".repeat(64)}`,
    });
    const all = [...this.packets.entries()];
    return {
      address: getAddress(who),
      sent: all
        .filter(([, p]) => String(p.terms.creator).toLowerCase() === w)
        .map(([id, p]) => ({ ...entry(id, p), slots: Number(p.terms.slots), opened: p.opens.length, amountPerSlot: this.view(id)!.amountPerSlotDisplay })),
      kept: all.flatMap(([id, p]) =>
        p.opens
          .filter((o) => o.recipient.toLowerCase() === w)
          .map((o) => ({ ...entry(id, p), keepsakeId: o.keepsakeId, amount: this.view(id)!.amountPerSlotDisplay, openTx: o.tx })),
      ),
    };
  }

  /** Same counting rule as the server: every fake packet is a real user's (no project wallets here). */
  stats() {
    const all = [...this.packets.values()];
    const senders = new Set(all.map((p) => String(p.terms.creator).toLowerCase()));
    const recipients = new Set(all.flatMap((p) => p.opens.map((o) => o.recipient.toLowerCase())));
    return {
      senders: senders.size,
      recipients: recipients.size,
      wallets: new Set([...senders, ...recipients]).size,
      packets: all.length,
      openings: all.reduce((n, p) => n + p.opens.length, 0),
      demo: { packets: 0, openings: 0 },
      excludedWallets: projectWallets.wallets,
      syncedTo: "123456",
    };
  }

  wall() {
    const opens = [...this.packets.entries()].flatMap(([id, p]) =>
      p.opens.map((o) => ({
        packetId: id,
        keepsakeId: o.keepsakeId,
        recipient: o.recipient,
        demo: false,
        design: Number(p.terms.design),
        symbol: this.view(id)!.share.symbol,
        amount: this.view(id)!.amountPerSlotDisplay,
        tx: o.tx,
      })),
    );
    return { openings: opens.sort((a, b) => Number(b.keepsakeId) - Number(a.keepsakeId)).slice(0, app.home.wallSize) };
  }

  private async create(body: { terms: Record<string, string | number>; message: string; signature: Hex }) {
    const t = body.terms;
    const message = Object.fromEntries(
      Object.entries(t).map(([k, v]) => [k, ["amountPerSlot", "sealedUntil", "expiresAt", "nonce", "deadline"].includes(k) ? BigInt(v) : v]),
    );
    const ok = await verifyTypedData({
      address: t.creator as Address,
      domain: domain(CHAIN, PACKET),
      types: createTypes,
      primaryType: "Create",
      message: message as never,
      signature: body.signature,
    });
    if (!ok) return [400, { error: "bad_signature" }] as const;
    const id = String(this.packets.size + 1);
    this.seed(id, t, body.message);
    return [200, { txHash: `0x${"a".repeat(64)}`, packetId: id }] as const;
  }

  private async claim(b: { packetId: string; recipient: Address; deadline: string; linkSig: Hex; recipientSig: Hex }) {
    const p = this.packets.get(b.packetId);
    if (!p) return [404, { error: "not_found" }] as const;
    const pid = BigInt(b.packetId);
    const link = await verifyTypedData({ address: p.terms.claimSigner as Address, domain: domain(CHAIN, PACKET), types: claimTypes, primaryType: "Claim", message: { packetId: pid, recipient: b.recipient }, signature: b.linkSig });
    if (!link) return [400, { error: "bad_link_signature" }] as const;
    const own = await verifyTypedData({ address: b.recipient, domain: domain(CHAIN, PACKET), types: openTypes, primaryType: "Open", message: { packetId: pid, deadline: BigInt(b.deadline) }, signature: b.recipientSig });
    if (!own) return [400, { error: "bad_signature" }] as const;
    if (Date.now() / 1000 < Number(p.terms.sealedUntil)) return [400, { error: "still_sealed" }] as const;
    if (p.opens.some((o) => o.recipient.toLowerCase() === b.recipient.toLowerCase())) return [400, { error: "already_opened" }] as const;
    const keepsakeId = String(this.nextKeepsake++);
    p.opens.push({ recipient: getAddress(b.recipient), keepsakeId, tx: `0x${"b".repeat(64)}` });
    return [200, { txHash: `0x${"b".repeat(64)}`, packetId: b.packetId, keepsakeId }] as const;
  }

  async handle(route: Route) {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    const json = (status: number, body: unknown) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/api/config") return json(200, config);
    if (path === "/api/stats") return json(200, this.stats());
    if (path === "/api/wall") return json(200, this.wall());
    let m = /^\/api\/packet\/(\d+)$/.exec(path);
    if (m) {
      const v = this.view(m[1]!);
      return v ? json(200, v) : json(404, { error: "not_found" });
    }
    m = /^\/api\/wallet\/(0x[0-9a-fA-F]{40})$/.exec(path);
    if (m) return json(200, this.album(m[1]!));
    if (path === "/api/relay/create") {
      const [s, b] = await this.create(req.postDataJSON());
      if (s !== 200) this.errors.push(b.error);
      return json(s, b);
    }
    if (path === "/api/relay/claim") {
      const [s, b] = await this.claim(req.postDataJSON());
      if (s !== 200) this.errors.push(b.error);
      return json(s, b);
    }
    return json(404, { error: "not_found" });
  }
}

/** Routes /api/* to the fake chain and injects window.ethereum backed by a local key (EIP-1193 subset wagmi uses). */
export async function attach(context: BrowserContext, chain: FakeChain, key: Hex) {
  const account = privateKeyToAccount(key);
  await context.route("**/api/**", (r) => chain.handle(r));
  await context.exposeFunction("__sampulWallet", async (method: string, params: unknown[]) => {
    switch (method) {
      case "eth_requestAccounts":
      case "eth_accounts":
        return [account.address];
      case "eth_chainId":
        return `0x${CHAIN.toString(16)}`;
      case "net_version":
        return String(CHAIN);
      case "wallet_switchEthereumChain":
      case "wallet_requestPermissions":
        return null;
      case "eth_signTypedData_v4": {
        const data = JSON.parse(params[1] as string);
        delete data.types.EIP712Domain;
        // JSON carries uints as strings; viem wants bigints back.
        for (const f of data.types[data.primaryType] as { name: string; type: string }[])
          if (f.type.startsWith("uint")) data.message[f.name] = BigInt(data.message[f.name]);
        if (data.domain.chainId !== undefined) data.domain.chainId = Number(data.domain.chainId);
        return account.signTypedData({ domain: data.domain, types: data.types, primaryType: data.primaryType, message: data.message });
      }
      default:
        throw new Error(`unsupported ${method}`);
    }
  });
  await context.addInitScript(() => {
    const w = window as unknown as { __sampulWallet: (m: string, p: unknown[]) => Promise<unknown>; ethereum: unknown };
    w.ethereum = {
      request: ({ method, params }: { method: string; params?: unknown[] }) => w.__sampulWallet(method, params ?? []),
      on: () => undefined,
      removeListener: () => undefined,
    };
  });
  return account.address;
}

/** Wallet-free browser: only the fake API, no window.ethereum; the phone's own key is seeded into localStorage. */
export async function attachDevice(context: BrowserContext, chain: FakeChain, key: Hex) {
  await context.route("**/api/**", (r) => chain.handle(r));
  await context.addInitScript(([name, k]) => localStorage.setItem(name!, k!), [app.device.storageKey as string, key]);
  return privateKeyToAccount(key).address;
}

/** No horizontal overflow on the page (WebKit phone and 320 px are the ones that bite). */
export async function noOverflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
}
