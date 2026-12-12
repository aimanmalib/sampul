// Wallet-free use: the browser keeps one key of its own ("this phone") and signs Open / Create with it, using the same
// EIP-712 shapes as a wallet. The key stays in localStorage under the name from config/app.json `device.storageKey`;
// when storage is blocked (private mode, SecurityError, QuotaExceededError) it lives in memory for this visit only.
// Why a key and not a passkey smart wallet: a first-time smart wallet signs with ERC-6492 and the deployed contract's
// SignatureChecker refuses that (contracts/test/Erc6492.t.sol, D29); the contract is not changed during the event.
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import type { CreateTerms } from "../../api/src/eip712.js";
import { createTypes, domain, openTypes } from "./sign.js";

export interface KeyStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const memory = new Map<string, Hex>();
const KEY = /^0x[0-9a-fA-F]{64}$/;

function browserStore(): KeyStore | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null; // reading the property itself throws in some locked-down browsers
  }
}

/** The key this browser already has, or null when it never opened or made a packet without a wallet. */
export function readDeviceKey(name: string, store: KeyStore | null = browserStore()): Hex | null {
  const held = memory.get(name);
  if (held) return held;
  try {
    const v = store?.getItem(name) ?? null;
    return v && KEY.test(v) ? (v as Hex) : null;
  } catch {
    return null;
  }
}

/** The key for this browser, made on first use. */
export function deviceKey(name: string, store: KeyStore | null = browserStore()): Hex {
  const have = readDeviceKey(name, store);
  if (have) return have;
  const key = generatePrivateKey();
  try {
    if (!store) throw new Error("no storage");
    store.setItem(name, key);
    if (store.getItem(name) !== key) throw new Error("storage did not keep the key");
  } catch {
    memory.set(name, key);
  }
  return key;
}

export const deviceAddress = (key: Hex): Address => privateKeyToAccount(key).address;

export function signOpenAsDevice(key: Hex, chainId: number, packet: Address, packetId: bigint, deadline: bigint): Promise<Hex> {
  return privateKeyToAccount(key).signTypedData({ domain: domain(chainId, packet), types: openTypes, primaryType: "Open", message: { packetId, deadline } });
}

export function signCreateAsDevice(key: Hex, chainId: number, packet: Address, terms: CreateTerms): Promise<Hex> {
  return privateKeyToAccount(key).signTypedData({ domain: domain(chainId, packet), types: createTypes, primaryType: "Create", message: terms });
}

/** Test hook: forget the in-memory fallback. */
export const forgetMemoryKeys = () => memory.clear();
