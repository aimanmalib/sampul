// The home page wall: the most recent packet openings, newest first, read from the chain event index.
// Openings of demo packets (sent by a wallet in config/project-wallets.json) stay on the wall but carry demo: true,
// and the page labels them; they are never counted in /api/stats.
import { formatUnits, getAddress, type Address } from "viem";
import type { ShareLookup } from "./album.js";
import type { IndexData } from "./chain-index.js";

export interface WallEntry {
  packetId: string;
  keepsakeId: string;
  recipient: Address;
  demo: boolean;
  design: number;
  symbol: string | null;
  amount: string;
  tx: string;
}

export function wallOf(index: IndexData, size: number, lookup: ShareLookup, decimals: number): WallEntry[] {
  const byId = new Map(index.created.map((c) => [c.packetId, c]));
  const out: WallEntry[] = [];
  // Events are appended in chain order, so walking backwards gives the newest openings first.
  for (let i = index.opened.length - 1; i >= 0 && out.length < size; i--) {
    const o = index.opened[i]!;
    const c = byId.get(o.packetId);
    if (!c) continue;
    out.push({
      packetId: o.packetId.toString(),
      keepsakeId: o.keepsakeId.toString(),
      recipient: getAddress(o.recipient),
      demo: lookup.isProjectWallet(c.creator) || lookup.isProjectWallet(o.recipient),
      design: c.design,
      symbol: lookup.shareInfo(c.share).symbol,
      amount: formatUnits(o.amount, decimals),
      tx: o.tx,
    });
  }
  return out;
}
