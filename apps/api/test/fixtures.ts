// Shared fixtures for offline tests: the real config files (shape only, never their values) and a fake deployment.
import { getAddress, keccak256, toBytes, type Address } from "viem";
import { loadConfig, type Config } from "../src/config.js";
import type { Deployment } from "../src/deployment.js";
import type { CreateTerms } from "../src/eip712.js";

export const config: Config = loadConfig();

const addr = (n: number): Address => getAddress(`0x${n.toString(16).padStart(40, "0")}`);

export const deployment: Deployment = {
  packet: addr(0xabc),
  shares: Object.fromEntries(config.stocks.stocks.map((s, i) => [s.ticker, addr(0x1000 + i)])),
  deployBlock: 100n,
};

export const NOW = 1_800_000_000n;
export const DAY = 86_400n;

export function validTerms(message = "Selamat"): { terms: Record<string, unknown>; message: string; signature: string } {
  const terms: Record<keyof CreateTerms, string | number> = {
    creator: addr(0x111),
    share: Object.values(deployment.shares)[0] as string,
    amountPerSlot: (10n ** BigInt(config.stocks.decimals)).toString(),
    slots: 1,
    design: config.designs[0]!.index,
    sealedUntil: (NOW + 3600n).toString(),
    expiresAt: (NOW + 3600n + BigInt(config.app.limits.expiryDefaultDays) * DAY).toString(),
    claimSigner: addr(0x222),
    messageHash: keccak256(toBytes(message)),
    nonce: "7",
    deadline: (NOW + 60n).toString(),
  };
  return { terms, message, signature: `0x${"11".repeat(65)}` };
}
