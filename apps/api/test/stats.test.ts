import { describe, expect, it } from "vitest";
import type { Address } from "viem";
import type { IndexData } from "../src/chain-index.js";
import { computeStats } from "../src/stats.js";

const A = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address;
const created = (packetId: bigint, creator: Address) =>
  ({ packetId, creator, share: A(9), slots: 3, amountPerSlot: 1n, design: 0, sealedUntil: 0n, message: "", block: 1n, tx: "0x" }) as const;
const opened = (packetId: bigint, recipient: Address) => ({ packetId, recipient, keepsakeId: 99n, amount: 1n, block: 2n, tx: "0x" }) as const;

describe("computeStats", () => {
  const project = [{ address: A(0xfeed), role: "relayer", label: "relayer" }];
  it("counts distinct real wallets and leaves project wallets and demo packets out", () => {
    const index: IndexData = {
      created: [created(1n, A(1)), created(2n, A(1)), created(3n, A(0xfeed))],
      opened: [opened(1n, A(2)), opened(1n, A(3)), opened(2n, A(2)), opened(3n, A(4)), opened(2n, A(0xfeed))],
      reclaimed: [],
    };
    const s = computeStats(index, project);
    expect(s).toMatchObject({ senders: 1, recipients: 2, wallets: 3, packets: 2, openings: 3, demo: { packets: 1, openings: 2 } });
    expect(s.excludedWallets).toEqual(project);
  });
  it("is case-insensitive about addresses", () => {
    const index: IndexData = { created: [created(1n, A(0xfeed).toUpperCase().replace("0X", "0x") as Address)], opened: [], reclaimed: [] };
    expect(computeStats(index, project).packets).toBe(0);
  });
  it("counts a wallet that both sent and opened once", () => {
    const index: IndexData = { created: [created(1n, A(1)), created(2n, A(2))], opened: [opened(1n, A(2))], reclaimed: [] };
    expect(computeStats(index, project).wallets).toBe(2);
  });
});
