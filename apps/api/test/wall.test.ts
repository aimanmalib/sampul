import { describe, expect, it } from "vitest";
import type { Address } from "viem";
import type { IndexData } from "../src/chain-index.js";
import { wallOf } from "../src/wall.js";

const A = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address;
const created = (packetId: bigint, creator: Address, design = 1) =>
  ({ packetId, creator, share: A(9), slots: 9, amountPerSlot: 10n ** 18n, design, sealedUntil: 5n, message: "hi", block: 1n, tx: "0xc" }) as const;
const opened = (packetId: bigint, recipient: Address, keepsakeId: bigint) =>
  ({ packetId, recipient, keepsakeId, amount: 25n * 10n ** 17n, block: 2n, tx: `0xo${keepsakeId}` }) as const;
const lookup = {
  shareInfo: (a: Address) => (a === A(9) ? { ticker: "X", symbol: "tX" } : { ticker: null, symbol: null }),
  isProjectWallet: (a: string) => a.toLowerCase() === A(0xfeed),
};

describe("wallOf", () => {
  const index: IndexData = {
    created: [created(1n, A(1), 3), created(2n, A(0xfeed), 0)],
    opened: [opened(1n, A(2), 10n), opened(2n, A(3), 11n), opened(1n, A(4), 12n), opened(7n, A(5), 13n)],
    reclaimed: [],
  };
  it("lists the newest openings first and skips openings of unknown packets", () => {
    const w = wallOf(index, 12, lookup, 18);
    expect(w.map((e) => e.keepsakeId)).toEqual(["12", "11", "10"]);
    expect(w[0]).toMatchObject({ packetId: "1", recipient: A(4), design: 3, symbol: "tX", amount: "2.5", demo: false, tx: "0xo12" });
  });
  it("labels openings of demo packets and by project wallets as demo", () => {
    const w = wallOf({ ...index, opened: [...index.opened, opened(1n, A(0xfeed), 14n)] }, 12, lookup, 18);
    expect(w.map((e) => [e.keepsakeId, e.demo])).toEqual([
      ["14", true],
      ["12", false],
      ["11", true],
      ["10", false],
    ]);
  });
  it("stops at the configured size", () => {
    expect(wallOf(index, 2, lookup, 18).map((e) => e.keepsakeId)).toEqual(["12", "11"]);
  });
  it("is empty before anyone opens a packet", () => {
    expect(wallOf({ created: index.created, opened: [], reclaimed: [] }, 12, lookup, 18)).toEqual([]);
  });
});
