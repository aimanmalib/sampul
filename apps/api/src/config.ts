// Loads and checks the JSON files in config/. The code reads these values; it never keeps its own copy of them.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export type Address = `0x${string}`;

export interface AppConfig {
  name: string;
  url: string;
  chainId: number;
  chainName: string;
  rpc: string[];
  explorer: string;
  relayer: Address | null;
  builderCode: string | null;
  limits: {
    maxSlots: number;
    maxAmountPerSlot: string;
    maxPerPacket: string;
    messageMaxBytes: number;
    sealMaxDays: number;
    expiryMinDays: number;
    expiryMaxDays: number;
    expiryDefaultDays: number;
    signatureDeadlineMinutes: number;
  };
  relay: { perIpPerHour: number; perWalletPerHour: number };
  /** Wallet-free use: localStorage name of the key the browser keeps for itself. */
  device: { storageKey: string };
  chain: { getLogsChunkBlocks: number; packetCacheSeconds: number; statsCacheSeconds: number };
  gate: { contractLineCoverageMinPct: number };
  /** Home page: how many recent openings the wall shows, and the packet shown live in the phone frame (null = none). */
  home: { wallSize: number; showcasePacketId: string | null };
  /** Content-Security-Policy directives for HTML pages (keys starting with "_" are notes). */
  csp: Record<string, string[]>;
}

export interface Stock {
  ticker: string;
  symbol: string;
  name: string;
  company: string;
}

export interface StocksConfig {
  decimals: number;
  stocks: Stock[];
}

export interface Localised {
  ms: string;
  en: string;
}

export interface Design {
  index: number;
  id: string;
  name: Localised;
  greeting: Localised;
  colors: { paper: string; ink: string; accent: string };
}

export interface ProjectWallet {
  address: Address;
  role: string;
  label: string;
}

export interface Config {
  app: AppConfig;
  stocks: StocksConfig;
  designs: Design[];
  projectWallets: ProjectWallet[];
}

export class ConfigError extends Error {
  override name = "ConfigError";
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const BUILDER_CODE = /^bc_[a-z0-9]{8}$/;
const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;
const DECIMAL = /^[1-9][0-9]*$/;
const SLUG = /^[a-z][a-z0-9-]*$/;

type Json = Record<string, unknown>;

function fail(file: string, path: string, why: string): never {
  throw new ConfigError(`${file}: ${path} ${why}`);
}

function obj(v: unknown, file: string, path: string): Json {
  if (typeof v !== "object" || v === null || Array.isArray(v)) fail(file, path, "must be an object");
  return v as Json;
}

function str(v: unknown, file: string, path: string, re?: RegExp): string {
  if (typeof v !== "string" || v.length === 0) fail(file, path, "must be a non-empty string");
  if (re && !re.test(v)) fail(file, path, `does not match ${re}`);
  return v;
}

function int(v: unknown, file: string, path: string, min: number, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) fail(file, path, `must be an integer in [${min}, ${max}]`);
  return v;
}

function url(v: unknown, file: string, path: string): string {
  const s = str(v, file, path);
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    fail(file, path, "must be a URL");
  }
  if (u.protocol !== "https:") fail(file, path, "must use https");
  return s.replace(/\/$/, "");
}

function localised(v: unknown, file: string, path: string): Localised {
  const o = obj(v, file, path);
  return { ms: str(o.ms, file, `${path}.ms`), en: str(o.en, file, `${path}.en`) };
}

export function parseApp(raw: unknown, file = "app.json"): AppConfig {
  const o = obj(raw, file, "root");
  const rpc = o.rpc;
  if (!Array.isArray(rpc) || rpc.length === 0) fail(file, "rpc", "must be a non-empty list");
  const l = obj(o.limits, file, "limits");
  const limits = {
    maxSlots: int(l.maxSlots, file, "limits.maxSlots", 1, 255),
    maxAmountPerSlot: str(l.maxAmountPerSlot, file, "limits.maxAmountPerSlot", DECIMAL),
    maxPerPacket: str(l.maxPerPacket, file, "limits.maxPerPacket", DECIMAL),
    messageMaxBytes: int(l.messageMaxBytes, file, "limits.messageMaxBytes", 1, 1024),
    sealMaxDays: int(l.sealMaxDays, file, "limits.sealMaxDays", 0, 3650),
    expiryMinDays: int(l.expiryMinDays, file, "limits.expiryMinDays", 1, 3650),
    expiryMaxDays: int(l.expiryMaxDays, file, "limits.expiryMaxDays", 1, 3650),
    expiryDefaultDays: int(l.expiryDefaultDays, file, "limits.expiryDefaultDays", 1, 3650),
    signatureDeadlineMinutes: int(l.signatureDeadlineMinutes, file, "limits.signatureDeadlineMinutes", 1, 1440),
  };
  if (limits.expiryMinDays > limits.expiryMaxDays) fail(file, "limits.expiryMinDays", "is above expiryMaxDays");
  if (limits.expiryDefaultDays < limits.expiryMinDays || limits.expiryDefaultDays > limits.expiryMaxDays)
    fail(file, "limits.expiryDefaultDays", "is outside [expiryMinDays, expiryMaxDays]");
  if (BigInt(limits.maxAmountPerSlot) > BigInt(limits.maxPerPacket)) fail(file, "limits.maxAmountPerSlot", "is above maxPerPacket");
  const r = obj(o.relay, file, "relay");
  const c = obj(o.chain, file, "chain");
  const g = obj(o.gate, file, "gate");
  const dv = obj(o.device, file, "device");
  const h = obj(o.home, file, "home");
  const csp: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(obj(o.csp, file, "csp"))) {
    if (k.startsWith("_")) continue;
    if (!/^[a-z][a-z-]*$/.test(k)) fail(file, `csp.${k}`, "is not a directive name");
    if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || /[;\s]/.test(x))) fail(file, `csp.${k}`, "must be a list of single sources");
    csp[k] = v as string[];
  }
  return {
    name: str(o.name, file, "name"),
    url: url(o.url, file, "url"),
    chainId: int(o.chainId, file, "chainId", 1),
    chainName: str(o.chainName, file, "chainName"),
    rpc: rpc.map((x, i) => url(x, file, `rpc[${i}]`)),
    explorer: url(o.explorer, file, "explorer"),
    relayer: o.relayer === null ? null : (str(o.relayer, file, "relayer", ADDRESS) as Address),
    builderCode: o.builderCode === null ? null : str(o.builderCode, file, "builderCode", BUILDER_CODE),
    limits,
    relay: {
      perIpPerHour: int(r.perIpPerHour, file, "relay.perIpPerHour", 1),
      perWalletPerHour: int(r.perWalletPerHour, file, "relay.perWalletPerHour", 1),
    },
    device: { storageKey: str(dv.storageKey, file, "device.storageKey", /^[a-z][a-z0-9._-]{2,63}$/) },
    chain: {
      getLogsChunkBlocks: int(c.getLogsChunkBlocks, file, "chain.getLogsChunkBlocks", 1, 10000),
      packetCacheSeconds: int(c.packetCacheSeconds, file, "chain.packetCacheSeconds", 0),
      statsCacheSeconds: int(c.statsCacheSeconds, file, "chain.statsCacheSeconds", 0),
    },
    gate: { contractLineCoverageMinPct: int(g.contractLineCoverageMinPct, file, "gate.contractLineCoverageMinPct", 0, 100) },
    home: {
      wallSize: int(h.wallSize, file, "home.wallSize", 1, 48),
      showcasePacketId: h.showcasePacketId === null ? null : str(h.showcasePacketId, file, "home.showcasePacketId", /^[1-9][0-9]{0,30}$/),
    },
    csp,
  };
}

export function parseStocks(raw: unknown, file = "stocks.json"): StocksConfig {
  const o = obj(raw, file, "root");
  const list = o.stocks;
  if (!Array.isArray(list) || list.length === 0) fail(file, "stocks", "must be a non-empty list");
  const seen = new Set<string>();
  const stocks = list.map((v, i) => {
    const s = obj(v, file, `stocks[${i}]`);
    const ticker = str(s.ticker, file, `stocks[${i}].ticker`, /^[A-Z]{1,6}c$/);
    const symbol = str(s.symbol, file, `stocks[${i}].symbol`);
    if (symbol !== `t${ticker}`) fail(file, `stocks[${i}].symbol`, `must be t${ticker} (test tokens are marked)`);
    const name = str(s.name, file, `stocks[${i}].name`);
    if (!/no value/i.test(name)) fail(file, `stocks[${i}].name`, "must say the token has no value");
    if (seen.has(ticker)) fail(file, `stocks[${i}].ticker`, "is listed twice");
    seen.add(ticker);
    return { ticker, symbol, name, company: str(s.company, file, `stocks[${i}].company`) };
  });
  return { decimals: int(o.decimals, file, "decimals", 0, 18), stocks };
}

export function parseDesigns(raw: unknown, file = "designs.json"): Design[] {
  const o = obj(raw, file, "root");
  const list = o.designs;
  if (!Array.isArray(list) || list.length === 0) fail(file, "designs", "must be a non-empty list");
  const ids = new Set<string>();
  const indexes = new Set<number>();
  return list.map((v, i) => {
    const d = obj(v, file, `designs[${i}]`);
    const p = `designs[${i}]`;
    const index = int(d.index, file, `${p}.index`, 0, 255);
    const id = str(d.id, file, `${p}.id`, SLUG);
    if (ids.has(id)) fail(file, `${p}.id`, "is listed twice");
    if (indexes.has(index)) fail(file, `${p}.index`, "is listed twice");
    ids.add(id);
    indexes.add(index);
    const c = obj(d.colors, file, `${p}.colors`);
    return {
      index,
      id,
      name: localised(d.name, file, `${p}.name`),
      greeting: localised(d.greeting, file, `${p}.greeting`),
      colors: {
        paper: str(c.paper, file, `${p}.colors.paper`, HEX_COLOUR),
        ink: str(c.ink, file, `${p}.colors.ink`, HEX_COLOUR),
        accent: str(c.accent, file, `${p}.colors.accent`, HEX_COLOUR),
      },
    };
  });
}

export function parseProjectWallets(raw: unknown, file = "project-wallets.json"): ProjectWallet[] {
  const o = obj(raw, file, "root");
  const list = o.wallets;
  if (!Array.isArray(list)) fail(file, "wallets", "must be a list");
  const seen = new Set<string>();
  return list.map((v, i) => {
    const w = obj(v, file, `wallets[${i}]`);
    const address = str(w.address, file, `wallets[${i}].address`, ADDRESS) as Address;
    if (seen.has(address.toLowerCase())) fail(file, `wallets[${i}].address`, "is listed twice");
    seen.add(address.toLowerCase());
    return { address, role: str(w.role, file, `wallets[${i}].role`), label: str(w.label, file, `wallets[${i}].label`) };
  });
}

/** Repository config/ folder; SAMPUL_CONFIG_DIR overrides it (the container mounts its own copy). */
export function configDir(env: NodeJS.ProcessEnv = process.env): string {
  if (env.SAMPUL_CONFIG_DIR) return resolve(env.SAMPUL_CONFIG_DIR);
  return resolve(dirname(fileURLToPath(import.meta.url)), "../../../config");
}

function readJson(dir: string, name: string): unknown {
  const path = join(dir, name);
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    throw new ConfigError(`${name}: cannot read (${(e as Error).message})`);
  }
}

// The relayer sends every relayed transaction, so it must never count as a real user (Rules §13).
export function checkRelayerListed(app: AppConfig, wallets: ProjectWallet[]): void {
  if (app.relayer === null) return;
  const relayer = app.relayer.toLowerCase();
  if (!wallets.some((w) => w.address.toLowerCase() === relayer))
    fail("project-wallets.json", "wallets", `must list the relayer ${app.relayer} from app.json`);
}

export function loadConfig(dir = configDir()): Config {
  const config: Config = {
    app: parseApp(readJson(dir, "app.json")),
    stocks: parseStocks(readJson(dir, "stocks.json")),
    designs: parseDesigns(readJson(dir, "designs.json")),
    projectWallets: parseProjectWallets(readJson(dir, "project-wallets.json")),
  };
  checkRelayerListed(config.app, config.projectWallets);
  return config;
}
