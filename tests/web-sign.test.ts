// The web app's signing helpers: terms built from the form, the link key in the URL fragment, and the link signature
// that the contract checks (recovered here with the same EIP-712 definitions).
import { describe, expect, it } from "vitest";
import { keccak256, parseUnits, recoverTypedDataAddress, toBytes, type Address } from "viem";
import { buildTerms, byteLength, createBody, linkKeyFromHash, newLinkKey, shareLink, signClaim } from "../apps/web/src/sign.js";
import { claimTypes, domain } from "../apps/api/src/eip712.js";

const A = (n: number) => `0x${n.toString(16).padStart(40, "0")}` as Address;
const form = { share: A(5), amount: "2.5", slots: 4, design: 1, sealedUntil: 2_000, expiryDays: 30, message: "Selamat" };

describe("buildTerms", () => {
  it("counts expiry from the seal, keeps the deadline inside the server window and hashes the greeting", () => {
    const t = buildTerms(form, A(1), A(2), 18, 1_000, 20, 7n);
    expect(t.amountPerSlot).toBe(parseUnits("2.5", 18));
    expect(t.expiresAt).toBe(2_000n + 30n * 86_400n);
    expect(t.deadline).toBe(1_000n + 19n * 60n);
    expect(t.messageHash).toBe(keccak256(toBytes("Selamat")));
    expect(t).toMatchObject({ creator: A(1), claimSigner: A(2), slots: 4, design: 1, sealedUntil: 2_000n, nonce: 7n });
  });
  it("counts expiry from now for a packet that opens at once", () => {
    expect(buildTerms({ ...form, sealedUntil: 0 }, A(1), A(2), 18, 1_000, 20, 1n).expiresAt).toBe(1_000n + 30n * 86_400n);
  });
  it("sends bigints as decimal strings", () => {
    const body = createBody(buildTerms(form, A(1), A(2), 18, 1_000, 20, 7n), "Selamat", "0x12");
    expect(body.terms.amountPerSlot).toBe(parseUnits("2.5", 18).toString());
    expect(body.terms.slots).toBe(4);
    expect(JSON.parse(JSON.stringify(body))).toEqual(body);
  });
});

describe("link key", () => {
  it("travels in the fragment and is read back", () => {
    const k = newLinkKey();
    const url = shareLink("https://example.test", "12", k.key);
    expect(url).toBe(`https://example.test/p/12#k=${k.key}`);
    expect(linkKeyFromHash(new URL(url).hash)).toBe(k.key);
    expect(linkKeyFromHash("#k=0x12")).toBeNull();
    expect(linkKeyFromHash("")).toBeNull();
  });
  it("signs Claim{packetId, recipient} so the signer recovers to the key's address", async () => {
    const k = newLinkKey();
    const sig = await signClaim(k.key, 84532, A(0xabc), 3n, A(9));
    const who = await recoverTypedDataAddress({ domain: domain(84532, A(0xabc)), types: claimTypes, primaryType: "Claim", message: { packetId: 3n, recipient: A(9) }, signature: sig });
    expect(who).toBe(k.address);
  });
  it("measures greetings in bytes, not characters", () => {
    expect(byteLength("abc")).toBe(3);
    expect(byteLength("é")).toBe(2);
  });
});
