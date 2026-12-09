import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { constructorArgs, deploymentRecord, parseFunding } from "../src/chain-deploy.js";
import { configDir, ConfigError } from "../src/config.js";
import { loadDeployment, parseDeployment } from "../src/deployment.js";
import { config } from "./fixtures.js";

const owner = "0x00000000000000000000000000000000000000aa" as const;
const addr = (i: number) => `0x${i.toString(16).padStart(40, "0")}` as `0x${string}`;
const rawFunding = () => JSON.parse(readFileSync(join(configDir(), "funding.json"), "utf8")) as Record<string, unknown>;

describe("constructorArgs", () => {
  it("derives owner, base URI, limits in base units and one test share per stock", () => {
    const [o, base, limits, specs, escrow] = constructorArgs(config, owner);
    const unit = 10n ** BigInt(config.stocks.decimals);
    expect(o).toBe(owner);
    expect(base).toBe(`${config.app.url}/meta/`);
    expect(limits.maxPerPacket).toBe(BigInt(config.app.limits.maxPerPacket) * unit);
    expect(limits.maxSealSeconds).toBe(BigInt(config.app.limits.sealMaxDays) * 86_400n);
    expect(limits.minExpirySeconds < limits.maxExpirySeconds).toBe(true);
    expect(specs.map((s) => s.symbol)).toEqual(config.stocks.stocks.map((s) => s.symbol));
    expect(escrow).toEqual([]);
  });
});

describe("deploymentRecord", () => {
  it("keys shares by ticker and round-trips through parseDeployment", () => {
    const shares = config.stocks.stocks.map((_, i) => addr(i + 1));
    const rec = deploymentRecord(config, addr(99), shares, 123n, `0x${"ab".repeat(32)}`);
    const back = parseDeployment(JSON.parse(JSON.stringify(rec)));
    expect(back.packet.toLowerCase()).toBe(addr(99));
    expect(Object.keys(back.shares)).toEqual(config.stocks.stocks.map((s) => s.ticker));
    expect(back.deployBlock).toBe(123n);
  });

  it("refuses a contract whose share count differs from stocks.json", () => {
    expect(() => deploymentRecord(config, addr(99), [addr(1)], 1n, "0x00")).toThrow(ConfigError);
  });
});

describe("parseFunding", () => {
  it("accepts the repository funding config", () => {
    const f = parseFunding(rawFunding());
    expect(f.l1Rpc.length).toBeGreaterThan(0);
    expect(f.l2GasLimit).toBeGreaterThan(0);
  });

  it.each([
    ["l1StandardBridge", "0x123"],
    ["l1Rpc", ["http://plain"]],
    ["l2GasLimit", 0],
    ["minDeployBalanceEth", "lots"],
    ["demo", { message: "", amountPerSlot: "1", slots: 1, expiryDays: 30 }],
    ["demo", { message: "x", amountPerSlot: "0", slots: 1, expiryDays: 30 }],
    ["demo", { message: "x", amountPerSlot: "1", slots: 0, expiryDays: 30 }],
  ])("rejects a bad %s", (key, value) => {
    expect(() => parseFunding({ ...rawFunding(), [key]: value })).toThrow(ConfigError);
  });
});

describe("committed deployment", () => {
  it("is absent or matches stocks.json tickers", () => {
    const d = loadDeployment(configDir());
    if (d) expect(Object.keys(d.shares)).toEqual(config.stocks.stocks.map((s) => s.ticker));
  });
});
