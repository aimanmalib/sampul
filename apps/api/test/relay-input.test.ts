import { describe, expect, it } from "vitest";
import { keccak256, toBytes } from "viem";
import { InputError, parseClaim, parseCreate } from "../src/relay-input.js";
import { config, DAY, deployment, NOW, validTerms } from "./fixtures.js";

const limits = config.app.limits;
const unit = 10n ** BigInt(config.stocks.decimals);

function codeOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof InputError) return e.code;
    throw e;
  }
  return "ok";
}

function withTerms(patch: Record<string, unknown>, message?: string) {
  const b = validTerms(message);
  return { ...b, terms: { ...b.terms, ...patch } };
}

describe("parseCreate", () => {
  it("accepts a well-formed request and converts numbers", () => {
    const r = parseCreate(validTerms(), config, deployment, NOW);
    expect(r.terms.slots).toBe(1);
    expect(typeof r.terms.amountPerSlot).toBe("bigint");
    expect(r.message).toBe("Selamat");
  });
  it("rejects shares that are not test shares", () => {
    expect(codeOf(() => parseCreate(withTerms({ share: deployment.packet }), config, deployment, NOW))).toBe("share_not_allowed");
  });
  it("rejects unknown designs", () => {
    const unused = Math.max(...config.designs.map((d) => d.index)) + 1;
    expect(codeOf(() => parseCreate(withTerms({ design: unused }), config, deployment, NOW))).toBe("bad_design");
  });
  it("enforces slot and amount limits from config", () => {
    expect(codeOf(() => parseCreate(withTerms({ slots: limits.maxSlots + 1 }), config, deployment, NOW))).toBe("bad_slots");
    expect(codeOf(() => parseCreate(withTerms({ slots: 0 }), config, deployment, NOW))).toBe("bad_slots");
    expect(codeOf(() => parseCreate(withTerms({ amountPerSlot: "0" }), config, deployment, NOW))).toBe("bad_amount");
    const over = (BigInt(limits.maxAmountPerSlot) * unit + 1n).toString();
    expect(codeOf(() => parseCreate(withTerms({ amountPerSlot: over }), config, deployment, NOW))).toBe("bad_amount");
    const perSlot = BigInt(limits.maxPerPacket) * unit / BigInt(limits.maxSlots) + unit;
    if (perSlot <= BigInt(limits.maxAmountPerSlot) * unit) {
      const body = withTerms({ slots: limits.maxSlots, amountPerSlot: perSlot.toString() });
      expect(codeOf(() => parseCreate(body, config, deployment, NOW))).toBe("bad_amount");
    }
  });
  it("checks the greeting length and hash", () => {
    const long = "x".repeat(limits.messageMaxBytes + 1);
    expect(codeOf(() => parseCreate(withTerms({ messageHash: keccak256(toBytes(long)) }, long), config, deployment, NOW))).toBe("bad_message");
    expect(codeOf(() => parseCreate(withTerms({ messageHash: keccak256(toBytes("other")) }), config, deployment, NOW))).toBe("bad_message");
  });
  it("checks the seal and expiry window", () => {
    const farSeal = NOW + BigInt(limits.sealMaxDays) * DAY + 10n;
    expect(codeOf(() => parseCreate(withTerms({ sealedUntil: farSeal.toString() }), config, deployment, NOW))).toBe("bad_schedule");
    expect(codeOf(() => parseCreate(withTerms({ expiresAt: (NOW + 3700n).toString() }), config, deployment, NOW))).toBe("bad_schedule");
    const tooLate = NOW + 3600n + BigInt(limits.expiryMaxDays) * DAY + 1n;
    expect(codeOf(() => parseCreate(withTerms({ expiresAt: tooLate.toString() }), config, deployment, NOW))).toBe("bad_schedule");
  });
  it("checks the signature deadline", () => {
    expect(codeOf(() => parseCreate(withTerms({ deadline: NOW.toString() }), config, deployment, NOW))).toBe("signature_expired");
    const far = NOW + BigInt(limits.signatureDeadlineMinutes) * 60n + 1n;
    expect(codeOf(() => parseCreate(withTerms({ deadline: far.toString() }), config, deployment, NOW))).toBe("bad_deadline");
  });
  it("rejects malformed fields", () => {
    expect(codeOf(() => parseCreate(null, config, deployment, NOW))).toBe("bad_request");
    expect(codeOf(() => parseCreate(withTerms({ creator: "0x12" }), config, deployment, NOW))).toBe("bad_request");
    expect(codeOf(() => parseCreate(withTerms({ nonce: "-1" }), config, deployment, NOW))).toBe("bad_request");
    expect(codeOf(() => parseCreate(withTerms({ slots: 70000 }), config, deployment, NOW))).toBe("bad_request");
    expect(codeOf(() => parseCreate(withTerms({ messageHash: "0x12" }), config, deployment, NOW))).toBe("bad_request");
    expect(codeOf(() => parseCreate(withTerms({ claimSigner: "0x0000000000000000000000000000000000000000" }), config, deployment, NOW))).toBe("bad_claim_signer");
    expect(codeOf(() => parseCreate({ ...validTerms(), signature: "zz" }, config, deployment, NOW))).toBe("bad_request");
    expect(codeOf(() => parseCreate({ ...validTerms(), message: 5 }, config, deployment, NOW))).toBe("bad_request");
  });
});

describe("parseClaim", () => {
  const ok = { packetId: "3", recipient: "0x0000000000000000000000000000000000000333", deadline: (NOW + 60n).toString(), linkSig: "0x11", recipientSig: "0x22" };
  it("accepts a well-formed request", () => {
    expect(parseClaim(ok, config, NOW).packetId).toBe(3n);
  });
  it("rejects packet 0, bad deadlines and bad hex", () => {
    expect(codeOf(() => parseClaim({ ...ok, packetId: "0" }, config, NOW))).toBe("bad_request");
    expect(codeOf(() => parseClaim({ ...ok, deadline: "1" }, config, NOW))).toBe("signature_expired");
    expect(codeOf(() => parseClaim({ ...ok, linkSig: "nope" }, config, NOW))).toBe("bad_request");
  });
});
