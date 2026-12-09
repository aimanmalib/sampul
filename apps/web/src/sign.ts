// Pure helpers for the two signed actions. No wallet here: the caller passes a signer, so the shapes are unit-tested.
// The link key is a fresh private key made in the browser; only its address goes on chain, the key itself travels in the
// link's #fragment (never sent to any server) and signs Claim{packetId, recipient} for whoever opens.
import { bytesToHex, keccak256, parseUnits, toBytes, type Address, type Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { claimTypes, createTypes, domain, openTypes, type CreateTerms } from "../../api/src/eip712.js";

export { claimTypes, createTypes, domain, openTypes };

export interface CreateForm {
  share: Address;
  amount: string;
  slots: number;
  design: number;
  sealedUntil: number; // unix seconds; 0 = open now
  expiryDays: number;
  message: string;
}

export const byteLength = (s: string) => new TextEncoder().encode(s).length;

export function randomNonce(): bigint {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return BigInt(bytesToHex(b));
}

export function buildTerms(f: CreateForm, creator: Address, claimSigner: Address, decimals: number, nowSec: number, deadlineMinutes: number, nonce: bigint): CreateTerms {
  const start = Math.max(f.sealedUntil, nowSec);
  return {
    creator,
    share: f.share,
    amountPerSlot: parseUnits(f.amount, decimals),
    slots: f.slots,
    design: f.design,
    sealedUntil: BigInt(f.sealedUntil),
    expiresAt: BigInt(start + f.expiryDays * 86_400),
    claimSigner,
    messageHash: keccak256(toBytes(f.message)),
    nonce,
    // A minute shorter than the server allows, so a slow wallet prompt still lands inside the window.
    deadline: BigInt(nowSec + Math.max(1, deadlineMinutes - 1) * 60),
  };
}

/** JSON body for /api/relay/create: bigints as decimal strings. */
export function createBody(terms: CreateTerms, message: string, signature: Hex) {
  const t = Object.fromEntries(Object.entries(terms).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v]));
  return { terms: t, message, signature };
}

export function newLinkKey(): { key: Hex; address: Address } {
  const key = generatePrivateKey();
  return { key, address: privateKeyToAccount(key).address };
}

export function linkKeyFromHash(hash: string): Hex | null {
  const m = /(?:^#|&)k=(0x[0-9a-fA-F]{64})(?:&|$)/.exec(hash);
  return m ? (m[1] as Hex) : null;
}

export const shareLink = (origin: string, packetId: string, key: Hex) => `${origin}/p/${packetId}#k=${key}`;

/** The link key's signature over Claim{packetId, recipient}: proof the opener holds the link. */
export function signClaim(key: Hex, chainId: number, packet: Address, packetId: bigint, recipient: Address): Promise<Hex> {
  return privateKeyToAccount(key).signTypedData({
    domain: domain(chainId, packet),
    types: claimTypes,
    primaryType: "Claim",
    message: { packetId, recipient },
  });
}
