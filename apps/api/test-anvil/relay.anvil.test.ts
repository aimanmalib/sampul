// End to end on anvil: deploy SampulPacket from the Foundry build, run the real server against it, then
// create -> claim -> stats, a labelled demo packet from the project wallet, contract errors, art and metadata.
import { spawn, type ChildProcess } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPublicClient, createWalletClient, defineChain, http, keccak256, toBytes, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { constructorArgs } from "../src/chain-deploy.js";
import { packetAbi } from "../src/abi.js";
import { builderSuffix } from "../src/builder.js";
import { loadConfig } from "../src/config.js";
import { claimTypes, createTypes, domain, openTypes } from "../src/eip712.js";
import { start } from "../src/main.js";
import { deviceAddress, deviceKey, signCreateAsDevice, signOpenAsDevice } from "../../web/src/device.js";

const repo = resolve(import.meta.dirname, "../../..");
const config = loadConfig(join(repo, "config"));
// anvil's first default account (public test key) plays the project relayer.
const RELAYER_KEY: Hex = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const relayer = privateKeyToAccount(RELAYER_KEY);
const port = 20_000 + Math.floor(Math.random() * 20_000);
const rpc = `http://127.0.0.1:${port}`;
const chain = defineChain({
  id: config.app.chainId,
  name: "anvil",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [rpc] } },
});
const pub = createPublicClient({ chain, transport: http(rpc) });
const tmp = mkdtempSync(join(tmpdir(), "sampul-anvil-"));
const unit = 10n ** BigInt(config.stocks.decimals);

let anvil: ChildProcess;
let server: Server;
let base = "";
let packet: Address;
let share: Address;

async function waitForRpc(): Promise<void> {
  for (let i = 0; i < 100; i++) {
    try {
      await pub.getChainId();
      return;
    } catch {
      await new Promise((r) => setTimeout(r, 100));
    }
  }
  throw new Error("anvil did not start");
}

async function deploy(): Promise<{ packet: Address; shares: Address[]; block: bigint }> {
  const art = JSON.parse(readFileSync(join(repo, "contracts/out/SampulPacket.sol/SampulPacket.json"), "utf8"));
  const wallet = createWalletClient({ chain, transport: http(rpc), account: relayer });
  const hash = await wallet.deployContract({
    abi: art.abi,
    bytecode: art.bytecode.object,
    args: constructorArgs(config, relayer.address),
  });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  const addr = receipt.contractAddress!;
  const shares = (await pub.readContract({ address: addr, abi: packetAbi, functionName: "shares" })) as Address[];
  return { packet: addr, shares, block: receipt.blockNumber };
}

beforeAll(async () => {
  anvil = spawn("anvil", ["--port", String(port), "--chain-id", String(config.app.chainId), "--silent"], { stdio: "ignore" });
  await waitForRpc();
  const d = await deploy();
  packet = d.packet;
  share = d.shares[0]!;
  // Config copy: the anvil relayer replaces the real one, and the deployment file points at the local contract.
  cpSync(join(repo, "config"), join(tmp, "config"), { recursive: true });
  const app = JSON.parse(readFileSync(join(tmp, "config/app.json"), "utf8"));
  app.relayer = relayer.address;
  app.chain = { ...app.chain, packetCacheSeconds: 0, statsCacheSeconds: 0 }; // read fresh state after every tx
  writeFileSync(join(tmp, "config/app.json"), JSON.stringify(app));
  writeFileSync(
    join(tmp, "config/project-wallets.json"),
    JSON.stringify({ wallets: [{ address: relayer.address, role: "relayer", label: "anvil relayer" }] }),
  );
  const shares = Object.fromEntries(config.stocks.stocks.map((s, i) => [s.ticker, d.shares[i]]));
  writeFileSync(join(tmp, "config/sepolia.json"), JSON.stringify({ packet, shares, deployBlock: Number(d.block) }));
  writeFileSync(join(tmp, "key.json"), JSON.stringify({ address: relayer.address, private_key: RELAYER_KEY }));
  server = start({
    PORT: "0",
    SAMPUL_CONFIG_DIR: join(tmp, "config"),
    SAMPUL_RPC_URL: rpc,
    SAMPUL_RELAYER_KEY_FILE: join(tmp, "key.json"),
    SAMPUL_WEB_DIST: join(tmp, "no-dist"),
  });
  await new Promise<void>((r) => (server.listening ? r() : server.once("listening", () => r())));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(() => {
  server?.close();
  anvil?.kill();
  rmSync(tmp, { recursive: true, force: true });
});

async function post(path: string, body: unknown) {
  const r = await fetch(`${base}${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: r.status, body: (await r.json()) as Record<string, string> };
}

const s = (v: bigint | number) => v.toString();
let nonce = 0n;

async function createPacket(
  creator: PrivateKeyAccount,
  opts: { slots: number; seal: bigint; message: string },
  signer: PrivateKeyAccount = creator,
) {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const link = privateKeyToAccount(generatePrivateKey());
  const terms = {
    creator: creator.address,
    share,
    amountPerSlot: 2n * unit,
    slots: opts.slots,
    design: config.designs[1]!.index,
    sealedUntil: opts.seal,
    expiresAt: (opts.seal > now ? opts.seal : now) + 7n * 86_400n,
    claimSigner: link.address,
    messageHash: keccak256(toBytes(opts.message)),
    nonce: ++nonce,
    deadline: now + 600n,
  };
  const signature = await signer.signTypedData({ domain: domain(config.app.chainId, packet), types: createTypes, primaryType: "Create", message: terms });
  const wire = { ...terms, amountPerSlot: s(terms.amountPerSlot), sealedUntil: s(terms.sealedUntil), expiresAt: s(terms.expiresAt), nonce: s(terms.nonce), deadline: s(terms.deadline) };
  return { res: await post("/api/relay/create", { terms: wire, message: opts.message, signature }), link };
}

async function claimPacket(id: string, link: PrivateKeyAccount, recipient: PrivateKeyAccount) {
  const deadline = BigInt(Math.floor(Date.now() / 1000)) + 600n;
  const d = domain(config.app.chainId, packet);
  const linkSig = await link.signTypedData({ domain: d, types: claimTypes, primaryType: "Claim", message: { packetId: BigInt(id), recipient: recipient.address } });
  const recipientSig = await recipient.signTypedData({ domain: d, types: openTypes, primaryType: "Open", message: { packetId: BigInt(id), deadline } });
  return post("/api/relay/claim", { packetId: id, recipient: recipient.address, deadline: s(deadline), linkSig, recipientSig });
}

describe("relay on anvil", () => {
  const alice = privateKeyToAccount(generatePrivateKey());
  const bob = privateKeyToAccount(generatePrivateKey());
  let id = "";
  let link: PrivateKeyAccount;

  it("relays a gasless create signed by the user, with the builder-code suffix", async () => {
    const out = await createPacket(alice, { slots: 2, seal: 0n, message: "Selamat Hari Raya" });
    expect(out.res.status).toBe(200);
    id = out.res.body.packetId!;
    link = out.link;
    const tx = await pub.getTransaction({ hash: out.res.body.txHash as Hex });
    expect(tx.from.toLowerCase()).toBe(relayer.address.toLowerCase());
    expect(tx.input.endsWith(builderSuffix([config.app.builderCode!]).slice(2))).toBe(true);
  });

  it("relays a claim and mints the keepsake to the recipient", async () => {
    const r = await claimPacket(id, link, bob);
    expect(r.status).toBe(200);
    expect(r.body.packetId).toBe(id);
    expect(BigInt(r.body.keepsakeId!)).toBeGreaterThan(BigInt(id));
  });

  it("maps contract refusals to named errors", async () => {
    expect((await claimPacket(id, link, bob)).body.error).toBe("already_opened");
    expect((await claimPacket(id, link, alice)).body.error).toBe("creator_cannot_open");
    const later = BigInt(Math.floor(Date.now() / 1000)) + 3600n;
    const sealed = await createPacket(alice, { slots: 1, seal: later, message: "Tunggu" });
    expect(sealed.res.status).toBe(200);
    expect((await claimPacket(sealed.res.body.packetId!, sealed.link, bob)).body.error).toBe("still_sealed");
    const wrongLink = privateKeyToAccount(generatePrivateKey());
    expect((await claimPacket(id, wrongLink, privateKeyToAccount(generatePrivateKey()))).body.error).toBe("bad_link_signature");
  });

  it("rejects a create whose signature is not the creator's", async () => {
    const forged = await createPacket(alice, { slots: 1, seal: 0n, message: "x" }, bob);
    expect(forged.res).toMatchObject({ status: 400, body: { error: "bad_signature" } });
  });

  it("reads the packet with its greeting and openings", async () => {
    const body = (await (await fetch(`${base}/api/packet/${id}`)).json()) as Record<string, unknown>;
    expect(body).toMatchObject({ id, creator: alice.address, demo: false, slots: 2, opened: 1, message: "Selamat Hari Raya" });
    expect((body.opens as { recipient: string }[])[0]!.recipient).toBe(bob.address);
  });

  it("serves art and metadata for packets and keepsakes", async () => {
    const meta = (await (await fetch(`${base}/meta/${id}`)).json()) as { image: string; attributes: { trait_type: string; value: unknown }[] };
    expect(meta.image).toBe(`${config.app.url}/art/${id}.svg`);
    const art = await fetch(`${base}/art/${id}.svg`);
    expect(art.headers.get("content-type")).toContain("image/svg+xml");
    expect(await art.text()).toContain(config.designs[1]!.colors.paper);
    const opened = (await (await fetch(`${base}/api/packet/${id}`)).json()) as { opens: { keepsakeId: string }[] };
    const kmeta = (await (await fetch(`${base}/meta/${opened.opens[0]!.keepsakeId}`)).json()) as { attributes: { value: unknown }[] };
    expect(kmeta.attributes[0]!.value).toBe("Keepsake");
  });

  it("counts real wallets only: a demo packet from the project wallet is left out", async () => {
    const demo = await createPacket(relayer, { slots: 1, seal: 0n, message: "demo" });
    expect(demo.res.status).toBe(200);
    await claimPacket(demo.res.body.packetId!, demo.link, privateKeyToAccount(generatePrivateKey()));
    const stats = (await (await fetch(`${base}/api/stats`)).json()) as Record<string, unknown>;
    expect(stats).toMatchObject({ senders: 1, recipients: 1, packets: 2, openings: 1, demo: { packets: 1, openings: 1 } });
    expect((stats.excludedWallets as { address: string }[])[0]!.address).toBe(relayer.address);
    const demoView = (await (await fetch(`${base}/api/packet/${demo.res.body.packetId}`)).json()) as { demo: boolean };
    expect(demoView.demo).toBe(true);
  });

  it("a phone key (wallet-free, device.ts) makes and opens through the same relay checks; one changed field is refused", async () => {
    const store = () => {
      const m = new Map<string, string>();
      return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    };
    const maker = deviceKey(config.app.device.storageKey, store());
    const opener = deviceKey(config.app.device.storageKey, store());
    const now = BigInt(Math.floor(Date.now() / 1000));
    const link = privateKeyToAccount(generatePrivateKey());
    const terms = {
      creator: deviceAddress(maker), share, amountPerSlot: unit, slots: 1, design: config.designs[0]!.index, sealedUntil: 0n,
      expiresAt: now + 7n * 86_400n, claimSigner: link.address, messageHash: keccak256(toBytes("Dari telefon")), nonce: ++nonce, deadline: now + 600n,
    };
    const signature = await signCreateAsDevice(maker, config.app.chainId, packet, terms);
    const wire = (t: typeof terms) => ({ ...t, amountPerSlot: s(t.amountPerSlot), sealedUntil: s(t.sealedUntil), expiresAt: s(t.expiresAt), nonce: s(t.nonce), deadline: s(t.deadline) });
    // Sabotage: the same signature over terms with one field changed must not pass the relay.
    expect((await post("/api/relay/create", { terms: wire({ ...terms, slots: 2 }), message: "Dari telefon", signature })).body.error).toBe("bad_signature");
    const made = await post("/api/relay/create", { terms: wire(terms), message: "Dari telefon", signature });
    expect(made.status).toBe(200);
    const pid = made.body.packetId!;

    const who = deviceAddress(opener);
    const deadline = now + 600n;
    const linkSig = await link.signTypedData({ domain: domain(config.app.chainId, packet), types: claimTypes, primaryType: "Claim", message: { packetId: BigInt(pid), recipient: who } });
    const recipientSig = await signOpenAsDevice(opener, config.app.chainId, packet, BigInt(pid), deadline);
    const bad = await post("/api/relay/claim", { packetId: pid, recipient: who, deadline: s(deadline + 1n), linkSig, recipientSig });
    expect(bad.body.error).toBe("bad_signature");
    const opened = await post("/api/relay/claim", { packetId: pid, recipient: who, deadline: s(deadline), linkSig, recipientSig });
    expect(opened.status).toBe(200);
    const album = (await (await fetch(`${base}/api/wallet/${who}`)).json()) as { kept: { packetId: string }[] };
    expect(album.kept.map((k) => k.packetId)).toContain(pid);
  });
});
