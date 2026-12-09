// Parses and checks relay requests before any RPC call: shapes, limits from config/app.json, allowed shares and designs.
// The contract checks the same rules again; this layer only turns obvious mistakes into clear 400 answers cheaply.
import { getAddress, isAddress, isHex, keccak256, toBytes, type Address, type Hex } from "viem";
import type { Config } from "./config.js";
import type { Deployment } from "./deployment.js";
import type { CreateTerms } from "./eip712.js";

export class InputError extends Error {
  override name = "InputError";
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface CreateRequest {
  terms: CreateTerms;
  message: string;
  signature: Hex;
}

export interface ClaimRequest {
  packetId: bigint;
  recipient: Address;
  deadline: bigint;
  linkSig: Hex;
  recipientSig: Hex;
}

type Json = Record<string, unknown>;

function asObject(v: unknown, what: string): Json {
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw new InputError("bad_request", `${what} must be an object`);
  return v as Json;
}

function address(v: unknown, what: string): Address {
  if (typeof v !== "string" || !isAddress(v, { strict: false })) throw new InputError("bad_request", `${what} must be an address`);
  return getAddress(v);
}

function uint(v: unknown, what: string, max = 2n ** 256n - 1n): bigint {
  const ok = (typeof v === "string" && /^(0|[1-9][0-9]{0,77})$/.test(v)) || (typeof v === "number" && Number.isSafeInteger(v) && v >= 0);
  if (!ok) throw new InputError("bad_request", `${what} must be a whole number`);
  const n = BigInt(v as string | number);
  if (n > max) throw new InputError("bad_request", `${what} is too large`);
  return n;
}

function hex(v: unknown, what: string, bytes?: number): Hex {
  if (typeof v !== "string" || !isHex(v, { strict: true })) throw new InputError("bad_request", `${what} must be hex`);
  if (bytes !== undefined && v.length !== 2 + bytes * 2) throw new InputError("bad_request", `${what} must be ${bytes} bytes`);
  if (v.length > 2 + 4096) throw new InputError("bad_request", `${what} is too long`);
  return v as Hex;
}

const DAY = 86_400n;

export function parseCreate(body: unknown, config: Config, deployment: Deployment, nowSec: bigint): CreateRequest {
  const o = asObject(body, "body");
  const t = asObject(o.terms, "terms");
  const { limits } = config.app;
  const unit = 10n ** BigInt(config.stocks.decimals);
  const terms: CreateTerms = {
    creator: address(t.creator, "terms.creator"),
    share: address(t.share, "terms.share"),
    amountPerSlot: uint(t.amountPerSlot, "terms.amountPerSlot"),
    slots: Number(uint(t.slots, "terms.slots", 65_535n)),
    design: Number(uint(t.design, "terms.design", 255n)),
    sealedUntil: uint(t.sealedUntil, "terms.sealedUntil", 2n ** 64n - 1n),
    expiresAt: uint(t.expiresAt, "terms.expiresAt", 2n ** 64n - 1n),
    claimSigner: address(t.claimSigner, "terms.claimSigner"),
    messageHash: hex(t.messageHash, "terms.messageHash", 32),
    nonce: uint(t.nonce, "terms.nonce"),
    deadline: uint(t.deadline, "terms.deadline"),
  };
  if (typeof o.message !== "string") throw new InputError("bad_request", "message must be a string");
  const message = o.message;
  const signature = hex(o.signature, "signature");

  const shares = Object.values(deployment.shares).map((a) => a.toLowerCase());
  if (!shares.includes(terms.share.toLowerCase())) throw new InputError("share_not_allowed", "share is not one of the test shares");
  if (!config.designs.some((d) => d.index === terms.design)) throw new InputError("bad_design", "unknown design");
  if (terms.slots < 1 || terms.slots > limits.maxSlots) throw new InputError("bad_slots", `slots must be 1 to ${limits.maxSlots}`);
  if (terms.amountPerSlot === 0n || terms.amountPerSlot > BigInt(limits.maxAmountPerSlot) * unit)
    throw new InputError("bad_amount", `amount per slot must be above 0 and at most ${limits.maxAmountPerSlot}`);
  if (terms.amountPerSlot * BigInt(terms.slots) > BigInt(limits.maxPerPacket) * unit)
    throw new InputError("bad_amount", `a packet holds at most ${limits.maxPerPacket}`);
  if (new TextEncoder().encode(message).length > limits.messageMaxBytes)
    throw new InputError("bad_message", `message is longer than ${limits.messageMaxBytes} bytes`);
  if (keccak256(toBytes(message)) !== terms.messageHash.toLowerCase()) throw new InputError("bad_message", "message does not match its hash");
  if (terms.claimSigner === "0x0000000000000000000000000000000000000000") throw new InputError("bad_claim_signer", "link key is missing");
  if (terms.sealedUntil > nowSec + BigInt(limits.sealMaxDays) * DAY) throw new InputError("bad_schedule", "seal is too far away");
  const start = terms.sealedUntil > nowSec ? terms.sealedUntil : nowSec;
  if (terms.expiresAt < start + BigInt(limits.expiryMinDays) * DAY || terms.expiresAt > start + BigInt(limits.expiryMaxDays) * DAY)
    throw new InputError("bad_schedule", "expiry is outside the allowed window");
  checkDeadline(terms.deadline, nowSec, limits.signatureDeadlineMinutes);
  return { terms, message, signature };
}

export function parseClaim(body: unknown, config: Config, nowSec: bigint): ClaimRequest {
  const o = asObject(body, "body");
  const req: ClaimRequest = {
    packetId: uint(o.packetId, "packetId"),
    recipient: address(o.recipient, "recipient"),
    deadline: uint(o.deadline, "deadline"),
    linkSig: hex(o.linkSig, "linkSig"),
    recipientSig: hex(o.recipientSig, "recipientSig"),
  };
  if (req.packetId === 0n) throw new InputError("bad_request", "packetId must be above 0");
  checkDeadline(req.deadline, nowSec, config.app.limits.signatureDeadlineMinutes);
  return req;
}

// A signature must still be valid when the transaction lands, and must not live longer than the configured window.
function checkDeadline(deadline: bigint, nowSec: bigint, minutes: number): void {
  if (deadline <= nowSec) throw new InputError("signature_expired", "signature deadline has passed");
  if (deadline > nowSec + BigInt(minutes) * 60n) throw new InputError("bad_deadline", `signature deadline must be within ${minutes} minutes`);
}
