// Wallet-free use (apps/web/src/device.ts): the phone's key survives a reload, falls back to memory when storage throws,
// and its Open / Create signatures recover to the phone's own address under the contract's EIP-712 definitions.
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { recoverTypedDataAddress, verifyTypedData, type Address } from "viem";
import { deviceAddress, deviceKey, forgetMemoryKeys, readDeviceKey, signCreateAsDevice, signOpenAsDevice, type KeyStore } from "../apps/web/src/device.js";
import { buildTerms } from "../apps/web/src/sign.js";
import { createTypes, domain, openTypes } from "../apps/api/src/eip712.js";

const app = JSON.parse(readFileSync(new URL("../config/app.json", import.meta.url), "utf8"));
const NAME: string = app.device.storageKey;
const PACKET = "0x0000000000000000000000000000000000000abc" as Address;
const CHAIN: number = app.chainId;

class MapStore implements KeyStore {
  m = new Map<string, string>();
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, v);
  }
}
class Throwing implements KeyStore {
  constructor(private readonly name: string) {}
  getItem(): string | null {
    throw new DOMException("blocked", this.name);
  }
  setItem(): void {
    throw new DOMException("blocked", this.name);
  }
}

beforeEach(forgetMemoryKeys);

describe("device key", () => {
  it("reads its storage name from config, not from code", () => {
    expect(NAME).toMatch(/^[a-z][a-z0-9._-]+$/);
    expect(readFileSync(new URL("../apps/web/src/device.ts", import.meta.url), "utf8")).not.toContain(`"${NAME}"`);
  });

  it("is made once and kept across a reload (same storage, fresh module memory)", () => {
    const store = new MapStore();
    expect(readDeviceKey(NAME, store)).toBeNull();
    const k = deviceKey(NAME, store);
    expect(k).toMatch(/^0x[0-9a-f]{64}$/);
    forgetMemoryKeys(); // what a reload does to the in-memory fallback
    expect(readDeviceKey(NAME, store)).toBe(k);
    expect(deviceKey(NAME, store)).toBe(k);
  });

  it.each(["SecurityError", "QuotaExceededError"])("falls back to memory for the visit when storage throws %s", (err) => {
    const store = new Throwing(err);
    const k = deviceKey(NAME, store);
    expect(deviceKey(NAME, store)).toBe(k);
    expect(readDeviceKey(NAME, store)).toBe(k);
    forgetMemoryKeys();
    expect(readDeviceKey(NAME, store)).toBeNull();
  });

  it("falls back to memory when there is no storage at all, and ignores a damaged stored value", () => {
    const k = deviceKey(NAME, null);
    expect(readDeviceKey(NAME, null)).toBe(k);
    forgetMemoryKeys();
    const store = new MapStore();
    store.setItem(NAME, "not-a-key");
    expect(readDeviceKey(NAME, store)).toBeNull();
  });
});

describe("device signatures", () => {
  const key = deviceKey(NAME, new MapStore());
  const me = deviceAddress(key);
  const d = domain(CHAIN, PACKET);

  it("Open recovers to the phone's address; changing one field breaks it", async () => {
    const sig = await signOpenAsDevice(key, CHAIN, PACKET, 7n, 1_000n);
    const message = { packetId: 7n, deadline: 1_000n };
    expect(await verifyTypedData({ address: me, domain: d, types: openTypes, primaryType: "Open", message, signature: sig })).toBe(true);
    expect(await verifyTypedData({ address: me, domain: d, types: openTypes, primaryType: "Open", message: { ...message, packetId: 8n }, signature: sig })).toBe(false);
    expect(await verifyTypedData({ address: me, domain: domain(CHAIN + 1, PACKET), types: openTypes, primaryType: "Open", message, signature: sig })).toBe(false);
  });

  it("Create recovers to the phone's address as creator; changing one field breaks it", async () => {
    const form = { share: PACKET, amount: "1", slots: 1, design: 0, sealedUntil: 0, expiryDays: 30, message: "Salam" };
    const terms = buildTerms(form, me, me, 18, 1_000, 20, 3n);
    const sig = await signCreateAsDevice(key, CHAIN, PACKET, terms);
    expect(await recoverTypedDataAddress({ domain: d, types: createTypes, primaryType: "Create", message: terms, signature: sig })).toBe(me);
    expect(await recoverTypedDataAddress({ domain: d, types: createTypes, primaryType: "Create", message: { ...terms, slots: 2 }, signature: sig })).not.toBe(me);
  });
});
