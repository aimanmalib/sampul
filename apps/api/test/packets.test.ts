// Packets.get on an id the contract never issued: the contract reverts UnknownPacket, which is a missing packet (null -> 404),
// while any other read failure still throws (502). Regression: the live site answered 502 for /api/packet/999.
import { ContractFunctionExecutionError, ContractFunctionRevertedError, encodeErrorResult, type PublicClient } from "viem";
import { describe, expect, it } from "vitest";
import { packetAbi } from "../src/abi.js";
import type { ChainIndex } from "../src/chain-index.js";
import { Packets } from "../src/packets.js";
import { config, deployment } from "./fixtures.js";

const abi = packetAbi;
const reverted = (errorName: string, args: readonly unknown[]) =>
  new ContractFunctionExecutionError(
    new ContractFunctionRevertedError({ abi, data: encodeErrorResult({ abi, errorName, args } as never), functionName: "packet" }),
    { abi, functionName: "packet", args: [9n], contractAddress: deployment.packet },
  );
const index = { sync: async () => undefined, created: [], opened: [], reclaimed: [], syncedTo: 1n } as unknown as ChainIndex;
const packetsWith = (readContract: () => Promise<unknown>) =>
  new Packets({ readContract } as unknown as PublicClient, config, deployment, index);

describe("Packets.get", () => {
  it("answers null for an id the contract never issued", async () => {
    await expect(packetsWith(async () => Promise.reject(reverted("UnknownPacket", [9n]))).get(9n)).resolves.toBeNull();
  });
  it("still throws on any other failure", async () => {
    await expect(packetsWith(async () => Promise.reject(reverted("PacketExpired", [9n]))).get(9n)).rejects.toThrow();
    await expect(packetsWith(async () => Promise.reject(new Error("socket hang up"))).get(9n)).rejects.toThrow("socket hang up");
  });
});
