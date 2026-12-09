// Pure helpers for the Base Sepolia deployment (S2): constructor arguments derived from config (same values as
// contracts/script/Deploy.s.sol), the deployment record written to config/sepolia.json, and the funding config.
import { getAddress, type Address } from "viem";
import { ConfigError, type Config } from "./config.js";

const DAY = 86_400n;

export function constructorArgs(config: Config, owner: Address) {
  const l = config.app.limits;
  const unit = 10n ** BigInt(config.stocks.decimals);
  return [
    owner,
    `${config.app.url}/meta/`,
    {
      maxSlots: l.maxSlots,
      maxPerPacket: BigInt(l.maxPerPacket) * unit,
      maxMessageBytes: l.messageMaxBytes,
      maxSealSeconds: BigInt(l.sealMaxDays) * DAY,
      minExpirySeconds: BigInt(l.expiryMinDays) * DAY,
      maxExpirySeconds: BigInt(l.expiryMaxDays) * DAY,
    },
    config.stocks.stocks.map((s) => ({ name: s.name, symbol: s.symbol })),
    [] as Address[],
  ] as const;
}

export interface DeploymentRecord {
  _note: string;
  chainId: number;
  packet: Address;
  shares: Record<string, Address>;
  deployBlock: number;
  deployTx: `0x${string}`;
}

/** Shape read back by deployment.ts; shares are keyed by ticker in config/stocks.json order. */
export function deploymentRecord(
  config: Config,
  packet: Address,
  shares: readonly Address[],
  deployBlock: bigint,
  deployTx: `0x${string}`,
): DeploymentRecord {
  const tickers = config.stocks.stocks.map((s) => s.ticker);
  if (shares.length !== tickers.length) throw new ConfigError(`contract has ${shares.length} shares, stocks.json lists ${tickers.length}`);
  return {
    _note: "Written by `node apps/api/dist/sepolia-cli.js deploy`. Test shares have no value and give no rights in any company.",
    chainId: config.app.chainId,
    packet: getAddress(packet),
    shares: Object.fromEntries(tickers.map((t, i) => [t, getAddress(shares[i]!)])),
    deployBlock: Number(deployBlock),
    deployTx,
  };
}

export interface Funding {
  l1ChainId: number;
  l1Rpc: string[];
  l1StandardBridge: Address;
  l2Bridge: Address;
  l2GasLimit: number;
  minDeployBalanceEth: string;
  demo: { message: string; amountPerSlot: string; slots: number; expiryDays: number };
}

export function parseFunding(raw: unknown): Funding {
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const addr = (k: string): Address => {
    const v = o[k];
    if (typeof v !== "string" || !/^0x[0-9a-fA-F]{40}$/.test(v)) throw new ConfigError(`funding.json: ${k} must be an address`);
    return getAddress(v);
  };
  const rpc = o.l1Rpc;
  if (!Array.isArray(rpc) || rpc.length === 0 || !rpc.every((u) => typeof u === "string" && u.startsWith("https://")))
    throw new ConfigError("funding.json: l1Rpc must be a list of https URLs");
  const pos = (v: unknown, k: string): number => {
    if (typeof v !== "number" || !Number.isInteger(v) || v <= 0) throw new ConfigError(`funding.json: ${k} must be a positive integer`);
    return v;
  };
  const int = (k: string): number => pos(o[k], k);
  const min = o.minDeployBalanceEth;
  if (typeof min !== "string" || !/^\d+(\.\d+)?$/.test(min)) throw new ConfigError("funding.json: minDeployBalanceEth must be a decimal string");
  const d = (typeof o.demo === "object" && o.demo !== null ? o.demo : {}) as Record<string, unknown>;
  if (typeof d.message !== "string" || d.message.length === 0) throw new ConfigError("funding.json: demo.message must be text");
  if (typeof d.amountPerSlot !== "string" || !/^[1-9]\d*$/.test(d.amountPerSlot))
    throw new ConfigError("funding.json: demo.amountPerSlot must be a whole number string");
  return {
    demo: { message: d.message, amountPerSlot: d.amountPerSlot, slots: pos(d.slots, "demo.slots"), expiryDays: pos(d.expiryDays, "demo.expiryDays") },
    l1ChainId: int("l1ChainId"),
    l1Rpc: rpc as string[],
    l1StandardBridge: addr("l1StandardBridge"),
    l2Bridge: addr("l2Bridge"),
    l2GasLimit: int("l2GasLimit"),
    minDeployBalanceEth: min,
  };
}
