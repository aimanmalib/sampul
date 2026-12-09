// Contract addresses for the configured chain, written by the deploy step (S2) to config/sepolia.json. Until that file exists
// the server still serves the site, health and config-backed routes, and reports the chain as "not deployed".
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { getAddress, type Address } from "viem";
import { ConfigError } from "./config.js";

export interface Deployment {
  packet: Address;
  /** Test share address by ticker (same order and tickers as config/stocks.json). */
  shares: Record<string, Address>;
  deployBlock: bigint;
}

export function parseDeployment(raw: unknown, file = "sepolia.json"): Deployment {
  if (typeof raw !== "object" || raw === null) throw new ConfigError(`${file}: root must be an object`);
  const o = raw as Record<string, unknown>;
  const addr = (v: unknown, path: string): Address => {
    if (typeof v !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(v)) throw new ConfigError(`${file}: ${path} must be an address`);
    return getAddress(v);
  };
  if (typeof o.shares !== "object" || o.shares === null) throw new ConfigError(`${file}: shares must be an object`);
  const shares: Record<string, Address> = {};
  for (const [ticker, a] of Object.entries(o.shares)) shares[ticker] = addr(a, `shares.${ticker}`);
  if (typeof o.deployBlock !== "number" || !Number.isInteger(o.deployBlock) || o.deployBlock < 0)
    throw new ConfigError(`${file}: deployBlock must be a block number`);
  return { packet: addr(o.packet, "packet"), shares, deployBlock: BigInt(o.deployBlock) };
}

export function loadDeployment(dir: string, file = "sepolia.json"): Deployment | null {
  const path = join(dir, file);
  if (!existsSync(path)) return null;
  return parseDeployment(JSON.parse(readFileSync(path, "utf8")), file);
}
