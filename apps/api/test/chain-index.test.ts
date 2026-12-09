import { describe, expect, it } from "vitest";
import type { PublicClient } from "viem";
import { ChainIndex } from "../src/chain-index.js";
import { deployment } from "./fixtures.js";

function stub(latest: bigint) {
  const calls: { from: bigint; to: bigint }[] = [];
  const blockArgs: unknown[] = [];
  const pub = {
    getBlockNumber: async (a: unknown) => {
      blockArgs.push(a);
      return latest;
    },
    getLogs: async ({ fromBlock, toBlock }: { fromBlock: bigint; toBlock: bigint }) => {
      calls.push({ from: fromBlock, to: toBlock });
      return [];
    },
  } as unknown as PublicClient;
  return { pub, calls, blockArgs };
}

describe("ChainIndex", () => {
  it("reads logs from the deploy block in chunks no larger than configured", async () => {
    const { pub, calls } = stub(deployment.deployBlock + 25_000n);
    const index = new ChainIndex(pub, deployment, 10_000);
    await index.sync(0);
    expect(calls[0]!.from).toBe(deployment.deployBlock);
    expect(calls.every((c) => c.to - c.from + 1n <= 10_000n)).toBe(true);
    expect(calls.at(-1)!.to).toBe(deployment.deployBlock + 25_000n);
    expect(calls.length).toBe(3);
    expect(index.syncedTo).toBe(deployment.deployBlock + 25_000n);
  });
  it("asks for an uncached block number (regression: viem caches it and new events were missed)", async () => {
    const { pub, blockArgs } = stub(deployment.deployBlock);
    await new ChainIndex(pub, deployment, 10).sync(0);
    expect(blockArgs[0]).toEqual({ cacheTime: 0 });
  });
  it("syncs at most once per max age and shares a running sync", async () => {
    let t = 1_000;
    const { pub, blockArgs } = stub(deployment.deployBlock);
    const index = new ChainIndex(pub, deployment, 10, () => t);
    await Promise.all([index.sync(60), index.sync(60)]);
    await index.sync(60);
    expect(blockArgs.length).toBe(1);
    t += 61_000;
    await index.sync(60);
    expect(blockArgs.length).toBe(2);
  });
});
