// A wallet's album, read from the chain event index: packets it sent and keepsakes it received (one per opened packet).
// Demo packets (sent by a wallet in config/project-wallets.json) are flagged, never hidden: the page labels them.
import { formatUnits, getAddress, type Address } from "viem";
import type { IndexData } from "./chain-index.js";

export interface ShareLookup {
  shareInfo(address: Address): { ticker: string | null; symbol: string | null };
  isProjectWallet(a: string): boolean;
}

export interface AlbumEntry {
  packetId: string;
  creator: Address;
  demo: boolean;
  design: number;
  symbol: string | null;
  message: string | null;
  sealedUntil: number;
  tx: string;
}

export interface Album {
  address: Address;
  sent: (AlbumEntry & { slots: number; opened: number; amountPerSlot: string })[];
  kept: (AlbumEntry & { keepsakeId: string; amount: string; openTx: string })[];
}

export function albumOf(index: IndexData, wallet: Address, lookup: ShareLookup, decimals: number): Album {
  const who = wallet.toLowerCase();
  const byId = new Map(index.created.map((c) => [c.packetId, c]));
  const entry = (id: bigint) => {
    const c = byId.get(id);
    if (!c) return null;
    return {
      packetId: id.toString(),
      creator: getAddress(c.creator),
      demo: lookup.isProjectWallet(c.creator),
      design: c.design,
      symbol: lookup.shareInfo(c.share).symbol,
      message: c.message,
      sealedUntil: Number(c.sealedUntil),
      tx: c.tx,
    };
  };
  const sent = index.created
    .filter((c) => c.creator.toLowerCase() === who)
    .map((c) => ({
      ...entry(c.packetId)!,
      slots: c.slots,
      opened: index.opened.filter((o) => o.packetId === c.packetId).length,
      amountPerSlot: formatUnits(c.amountPerSlot, decimals),
    }));
  const kept = index.opened
    .filter((o) => o.recipient.toLowerCase() === who)
    .flatMap((o) => {
      const e = entry(o.packetId);
      return e ? [{ ...e, keepsakeId: o.keepsakeId.toString(), amount: formatUnits(o.amount, decimals), openTx: o.tx }] : [];
    });
  // Newest first on both shelves.
  sent.reverse();
  kept.reverse();
  return { address: getAddress(wallet), sent, kept };
}
