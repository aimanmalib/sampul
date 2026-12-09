// EIP-712 domain and types of SampulPacket (domain "Sampul" version "1"). The web app signs with the same definitions.
import type { Address, Hex } from "viem";

export const createTypes = {
  Create: [
    { name: "creator", type: "address" },
    { name: "share", type: "address" },
    { name: "amountPerSlot", type: "uint256" },
    { name: "slots", type: "uint16" },
    { name: "design", type: "uint8" },
    { name: "sealedUntil", type: "uint64" },
    { name: "expiresAt", type: "uint64" },
    { name: "claimSigner", type: "address" },
    { name: "messageHash", type: "bytes32" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export const claimTypes = {
  Claim: [
    { name: "packetId", type: "uint256" },
    { name: "recipient", type: "address" },
  ],
} as const;

export const openTypes = {
  Open: [
    { name: "packetId", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;

export type CreateTerms = {
  creator: Address;
  share: Address;
  amountPerSlot: bigint;
  slots: number;
  design: number;
  sealedUntil: bigint;
  expiresAt: bigint;
  claimSigner: Address;
  messageHash: Hex;
  nonce: bigint;
  deadline: bigint;
};

export function domain(chainId: number, verifyingContract: Address) {
  return { name: "Sampul", version: "1", chainId, verifyingContract } as const;
}
