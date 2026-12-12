import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { ConfigError, checkRelayerListed, configDir, loadConfig, parseApp, parseDesigns, parseProjectWallets, parseStocks } from "../src/config.js";

// Frozen fixtures: the checks below test the parser, not the values the owner keeps in config/.
const app = {
  name: "Fixture",
  url: "https://example.test/",
  chainId: 84532,
  chainName: "Base Sepolia",
  rpc: ["https://rpc.example.test"],
  explorer: "https://explorer.example.test",
  relayer: null,
  builderCode: null,
  limits: {
    maxSlots: 10,
    maxAmountPerSlot: "100",
    maxPerPacket: "1000",
    messageMaxBytes: 140,
    sealMaxDays: 30,
    expiryMinDays: 1,
    expiryMaxDays: 60,
    expiryDefaultDays: 7,
    signatureDeadlineMinutes: 20,
  },
  relay: { perIpPerHour: 5, perWalletPerHour: 2 },
  device: { storageKey: "sampul.device" },
  chain: { getLogsChunkBlocks: 10000, packetCacheSeconds: 15, statsCacheSeconds: 60 },
  gate: { contractLineCoverageMinPct: 95 },
  home: { wallSize: 12, showcasePacketId: "1" },
  csp: { _note: "notes are skipped", "default-src": ["'self'"], "upgrade-insecure-requests": [] },
};
const stock = { ticker: "ABCc", symbol: "tABCc", name: "Test ABCc (testnet, no value)", company: "Abc" };
const design = {
  index: 0,
  id: "fest",
  name: { ms: "Pesta", en: "Festival" },
  greeting: { ms: "Salam", en: "Hello" },
  colors: { paper: "#000000", ink: "#ffffff", accent: "#ff0000" },
};
const wallet = { address: "0x" + "ab".repeat(20), role: "relayer", label: "Relayer" };
const clone = <T>(v: T): T => structuredClone(v);

describe("parseApp", () => {
  it("accepts a complete file and trims the trailing slash of URLs", () => {
    const c = parseApp(app);
    expect(c.url).toBe("https://example.test");
    expect(c.relayer).toBeNull();
    expect(c.home).toEqual({ wallSize: 12, showcasePacketId: "1" });
  });
  it("reads CSP directives and skips note keys", () => {
    expect(parseApp(app).csp).toEqual({ "default-src": ["'self'"], "upgrade-insecure-requests": [] });
  });
  it("accepts no showcase packet", () => {
    expect(parseApp({ ...app, home: { wallSize: 3, showcasePacketId: null } }).home.showcasePacketId).toBeNull();
  });
  it("accepts a relayer address and a builder code of the right shape", () => {
    const c = parseApp({ ...app, relayer: wallet.address, builderCode: "bc_ab12cd34" });
    expect(c.relayer).toBe(wallet.address);
    expect(c.builderCode).toBe("bc_ab12cd34");
  });
  it.each([
    ["a bad builder code", { builderCode: "bc_TOO-LONG-x" }],
    ["a bad relayer address", { relayer: "0x1234" }],
    ["plain http", { url: "http://example.test" }],
    ["no RPC", { rpc: [] }],
    ["a getLogs chunk above 10k blocks", { chain: { ...app.chain, getLogsChunkBlocks: 10001 } }],
    ["a default expiry outside the range", { limits: { ...app.limits, expiryDefaultDays: 61 } }],
    ["a slot amount above the packet cap", { limits: { ...app.limits, maxAmountPerSlot: "1001" } }],
    ["a non-integer amount", { limits: { ...app.limits, maxPerPacket: "1.5" } }],
    ["an empty wall", { home: { ...app.home, wallSize: 0 } }],
    ["a showcase packet id that is not a number", { home: { ...app.home, showcasePacketId: "abc" } }],
    ["no CSP", { csp: undefined }],
    ["a CSP source that smuggles a second directive", { csp: { "img-src": ["'self'; script-src *"] } }],
    ["a CSP directive that is not a name", { csp: { "Img Src": ["'self'"] } }],
  ])("rejects %s", (_why, patch) => {
    expect(() => parseApp({ ...clone(app), ...patch })).toThrow(ConfigError);
  });
});

describe("parseStocks", () => {
  it("accepts marked test tokens", () => {
    expect(parseStocks({ decimals: 18, stocks: [stock] }).stocks).toHaveLength(1);
  });
  it.each([
    ["an unmarked symbol", { ...stock, symbol: "ABCc" }],
    ["a name that does not say no value", { ...stock, name: "Test ABCc" }],
  ])("rejects %s", (_why, s) => {
    expect(() => parseStocks({ decimals: 18, stocks: [s] })).toThrow(ConfigError);
  });
  it("rejects a ticker listed twice", () => {
    expect(() => parseStocks({ decimals: 18, stocks: [stock, stock] })).toThrow(/twice/);
  });
});

describe("parseDesigns", () => {
  it("accepts a design with both languages", () => {
    expect(parseDesigns({ designs: [design] })[0]?.name.en).toBe("Festival");
  });
  it("rejects a missing language", () => {
    expect(() => parseDesigns({ designs: [{ ...design, greeting: { ms: "Salam" } }] })).toThrow(/greeting\.en/);
  });
  it("rejects a reused on-chain index", () => {
    expect(() => parseDesigns({ designs: [design, { ...design, id: "other" }] })).toThrow(/index is listed twice/);
  });
  it("rejects a colour that is not #rrggbb", () => {
    expect(() => parseDesigns({ designs: [{ ...design, colors: { ...design.colors, ink: "white" } }] })).toThrow(ConfigError);
  });
});

describe("parseProjectWallets", () => {
  it("accepts an empty list", () => {
    expect(parseProjectWallets({ wallets: [] })).toEqual([]);
  });
  it("rejects the same wallet twice in any letter case", () => {
    const upper = { ...wallet, address: wallet.address.toUpperCase().replace("0X", "0x") };
    expect(() => parseProjectWallets({ wallets: [wallet, upper] })).toThrow(/twice/);
  });
});

describe("loadConfig", () => {
  let dir = "";
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = "";
  });
  it("reads the repository config/ folder", () => {
    const c = loadConfig();
    expect(c.app.chainId).toBeTypeOf("number");
    expect(c.stocks.stocks.length).toBeGreaterThan(0);
    expect(c.designs.length).toBeGreaterThan(0);
    expect(Array.isArray(c.projectWallets)).toBe(true);
  });
  it("refuses a relayer that is missing from the project wallets", () => {
    dir = mkdtempSync(join(tmpdir(), "sampul-config-"));
    const relayer = "0x" + "cd".repeat(20);
    writeFileSync(join(dir, "app.json"), JSON.stringify({ ...clone(app), relayer }));
    writeFileSync(join(dir, "stocks.json"), JSON.stringify({ decimals: 18, stocks: [stock] }));
    writeFileSync(join(dir, "designs.json"), JSON.stringify({ designs: [design] }));
    writeFileSync(join(dir, "project-wallets.json"), JSON.stringify({ wallets: [wallet] }));
    expect(() => loadConfig(dir)).toThrow(/must list the relayer/);
    writeFileSync(join(dir, "project-wallets.json"), JSON.stringify({ wallets: [wallet, { ...wallet, address: relayer.toUpperCase().replace("0X", "0x") }] }));
    expect(loadConfig(dir).app.relayer).toBe(relayer);
  });
  it("accepts no relayer with any wallet list", () => {
    expect(() => checkRelayerListed(parseApp(clone(app)), [])).not.toThrow();
  });
  it("follows SAMPUL_CONFIG_DIR and names the file that is missing", () => {
    dir = mkdtempSync(join(tmpdir(), "sampul-config-"));
    writeFileSync(join(dir, "app.json"), JSON.stringify(app));
    expect(configDir({ SAMPUL_CONFIG_DIR: dir })).toBe(dir);
    expect(() => loadConfig(dir)).toThrow(/stocks\.json: cannot read/);
  });
});
