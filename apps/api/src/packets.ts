// Packet views: live state from `packet(id)` (cached chain.packetCacheSeconds) joined with the event index (greeting,
// openings). Token lookups resolve both packet tokens and keepsakes (keepsake id -> packet id from PacketOpened).
import { formatUnits, getAddress, type Address, type PublicClient } from "viem";
import { packetAbi } from "./abi.js";
import type { ChainIndex } from "./chain-index.js";
import type { Config, Design } from "./config.js";
import type { Deployment } from "./deployment.js";
import { revertName } from "./relay.js";

export interface PacketView {
  id: string;
  creator: Address;
  demo: boolean;
  share: { address: Address; ticker: string | null; symbol: string | null };
  amountPerSlot: string;
  amountPerSlotDisplay: string;
  slots: number;
  opened: number;
  design: { index: number; id: string | null };
  sealedUntil: number;
  expiresAt: number;
  reclaimed: boolean;
  claimSigner: Address;
  message: string | null;
  createdTx: string | null;
  opens: { recipient: Address; keepsakeId: string; tx: string }[];
}

interface Live {
  creator: Address;
  slots: number;
  opened: number;
  design: number;
  reclaimed: boolean;
  share: Address;
  sealedUntil: bigint;
  expiresAt: bigint;
  claimSigner: Address;
  amountPerSlot: bigint;
}

export class Packets {
  private readonly cache = new Map<string, { at: number; live: Live }>();

  constructor(
    private readonly pub: PublicClient,
    private readonly config: Config,
    private readonly deployment: Deployment,
    private readonly index: ChainIndex,
    private readonly now: () => number = Date.now,
  ) {}

  private async live(id: bigint): Promise<Live | null> {
    const key = id.toString();
    const hit = this.cache.get(key);
    const maxAge = this.config.app.chain.packetCacheSeconds * 1000;
    if (hit && this.now() - hit.at < maxAge) return hit.live;
    let p: Live;
    try {
      p = (await this.pub.readContract({ address: this.deployment.packet, abi: packetAbi, functionName: "packet", args: [id] })) as Live;
    } catch (e) {
      // The contract reverts UnknownPacket for an id it never issued: that is a missing packet (404), not a chain failure (502).
      if (revertName(e) === "UnknownPacket") return null;
      throw e;
    }
    if (p.creator === "0x0000000000000000000000000000000000000000") return null;
    if (this.cache.size > 5000) this.cache.clear();
    this.cache.set(key, { at: this.now(), live: p });
    return p;
  }

  shareInfo(address: Address): { ticker: string | null; symbol: string | null } {
    const a = address.toLowerCase();
    const ticker = Object.entries(this.deployment.shares).find(([, v]) => v.toLowerCase() === a)?.[0] ?? null;
    const stock = this.config.stocks.stocks.find((s) => s.ticker === ticker);
    return { ticker, symbol: stock?.symbol ?? null };
  }

  design(index: number): Design | null {
    return this.config.designs.find((d) => d.index === index) ?? null;
  }

  isProjectWallet(a: string): boolean {
    return this.config.projectWallets.some((w) => w.address.toLowerCase() === a.toLowerCase());
  }

  async get(id: bigint): Promise<PacketView | null> {
    if (id <= 0n) return null;
    await this.index.sync(this.config.app.chain.packetCacheSeconds);
    const p = await this.live(id);
    if (!p) return null;
    const created = this.index.created.find((c) => c.packetId === id);
    return {
      id: id.toString(),
      creator: getAddress(p.creator),
      demo: this.isProjectWallet(p.creator),
      share: { address: getAddress(p.share), ...this.shareInfo(p.share) },
      amountPerSlot: p.amountPerSlot.toString(),
      amountPerSlotDisplay: formatUnits(p.amountPerSlot, this.config.stocks.decimals),
      slots: p.slots,
      opened: p.opened,
      design: { index: p.design, id: this.design(p.design)?.id ?? null },
      sealedUntil: Number(p.sealedUntil),
      expiresAt: Number(p.expiresAt),
      reclaimed: p.reclaimed,
      claimSigner: getAddress(p.claimSigner),
      message: created?.message ?? null,
      createdTx: created?.tx ?? null,
      opens: this.index.opened
        .filter((o) => o.packetId === id)
        .map((o) => ({ recipient: o.recipient, keepsakeId: o.keepsakeId.toString(), tx: o.tx })),
    };
  }

  /** Token id (packet or keepsake) to what the art and metadata need; null for unknown tokens. */
  async token(tokenId: bigint) {
    await this.index.sync(this.config.app.chain.packetCacheSeconds);
    const keepsake = this.index.opened.find((o) => o.keepsakeId === tokenId);
    const view = await this.get(keepsake ? keepsake.packetId : tokenId);
    if (!view) return null;
    // The design index is not checked on chain (D4): an unknown index is drawn with the first configured design.
    const design = this.design(view.design.index) ?? this.config.designs[0];
    if (!design) return null;
    const amount = keepsake
      ? formatUnits(keepsake.amount, this.config.stocks.decimals)
      : formatUnits(BigInt(view.amountPerSlot) * BigInt(view.slots), this.config.stocks.decimals);
    return { view, design, kind: keepsake ? ("keepsake" as const) : ("packet" as const), amount };
  }
}
