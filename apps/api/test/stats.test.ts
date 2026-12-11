import { readFileSync } from "node:fs";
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

  // Rules §13: creator and team wallets are excluded. Every wallet in the real config/project-wallets.json sends and opens
  // packets (in both address cases); no real count may move.
  const configured = JSON.parse(readFileSync(new URL("../../../config/project-wallets.json", import.meta.url), "utf8")).wallets as {
    address: Address; role: string; label: string;
  }[];
  const leaks = (count: typeof computeStats) => {
    const ws = configured.map((w) => w.address);
    const index: IndexData = {
      created: ws.flatMap((w, i) => [created(BigInt(2 * i + 1), w), created(BigInt(2 * i + 2), w.toUpperCase().replace("0X", "0x") as Address)]),
      opened: ws.flatMap((w, i) => [opened(BigInt(2 * i + 1), A(7)), opened(BigInt(2 * i + 2), w), opened(999n, w)]),
      reclaimed: [],
    };
    const s = count(index, configured);
    return { senders: s.senders, recipients: s.recipients, wallets: s.wallets, packets: s.packets, openings: s.openings };
  };
  it("never counts a configured project wallet or its demo packets", () => {
    expect(configured.length).toBeGreaterThan(0);
    expect(leaks(computeStats)).toEqual({ senders: 0, recipients: 0, wallets: 0, packets: 0, openings: 0 });
  });
  it("the check above catches a counter that drops the exclusion (sabotage)", () => {
    const sabotaged: typeof computeStats = (index) => computeStats(index, []);
    expect(Object.values(leaks(sabotaged)).some((n) => n > 0)).toBe(true);
  });
});
