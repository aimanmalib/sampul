import { describe, expect, it } from "vitest";
import type { Address } from "viem";
import { albumOf } from "../src/album.js";
import type { IndexData } from "../src/chain-index.js";

const A = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address;
const created = (packetId: bigint, creator: Address) =>
  ({ packetId, creator, share: A(9), slots: 3, amountPerSlot: 10n ** 18n, design: 2, sealedUntil: 5n, message: "hi", block: 1n, tx: "0xc" }) as const;
const opened = (packetId: bigint, recipient: Address, keepsakeId: bigint) =>
  ({ packetId, recipient, keepsakeId, amount: 10n ** 18n, block: 2n, tx: "0xo" }) as const;
const lookup = {
  shareInfo: (a: Address) => (a === A(9) ? { ticker: "X", symbol: "tX" } : { ticker: null, symbol: null }),
  isProjectWallet: (a: string) => a.toLowerCase() === A(0xfeed),
};

describe("albumOf", () => {
  const index: IndexData = {
    created: [created(1n, A(1)), created(2n, A(0xfeed)), created(3n, A(2))],
    opened: [opened(1n, A(2), 10n), opened(2n, A(2), 11n), opened(3n, A(1), 12n)],
    reclaimed: [],
  };
  it("lists sent packets with their opening count and kept keepsakes newest first", () => {
    const a = albumOf(index, A(2), lookup, 18);
    expect(a.sent.map((s) => [s.packetId, s.opened, s.amountPerSlot])).toEqual([["3", 1, "1"]]);
    expect(a.kept.map((k) => [k.packetId, k.keepsakeId, k.demo, k.symbol])).toEqual([
      ["2", "11", true, "tX"],
      ["1", "10", false, "tX"],
    ]);
    expect(a.kept[0]).toMatchObject({ message: "hi", design: 2, amount: "1", openTx: "0xo", tx: "0xc" });
  });
  it("matches the wallet case-insensitively and answers an empty album for a stranger", () => {
    expect(albumOf(index, A(1).toUpperCase().replace("0X", "0x") as Address, lookup, 18).sent).toHaveLength(1);
    expect(albumOf(index, A(77), lookup, 18)).toMatchObject({ sent: [], kept: [] });
  });
});
