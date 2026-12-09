import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { escapeXml, metadata, packetSvg } from "../src/art.js";
import { ConfigError } from "../src/config.js";
import { loadDeployment, parseDeployment } from "../src/deployment.js";
import { readRelayerKey } from "../src/main.js";
import { RateLimiter } from "../src/ratelimit.js";
import { errorCode } from "../src/relay.js";
import { config } from "./fixtures.js";

const tmp = mkdtempSync(join(tmpdir(), "sampul-api-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("art and metadata", () => {
  const design = config.designs[0]!;
  const base = { tokenId: 5n, kind: "packet" as const, packetId: 5n, design, symbol: "t<X>", amount: "10", appName: "S&mpul" };
  it("draws with the design colours and escapes text", () => {
    const svg = packetSvg(base);
    expect(svg).toContain(design.colors.paper);
    expect(svg).toContain(design.colors.accent);
    expect(svg).toContain("t&lt;X&gt;");
    expect(svg).not.toContain("t<X>");
    expect(escapeXml(`"'&`)).toBe("&quot;&apos;&amp;");
  });
  it("differs between a sealed packet and an opened keepsake", () => {
    expect(packetSvg(base)).not.toBe(packetSvg({ ...base, kind: "keepsake", tokenId: 6n }));
  });
  it("builds ERC-721 metadata with the testnet note and demo label", () => {
    const m = metadata({ ...base, url: "https://x.test", sealedUntil: 10n, demo: true, testnetNote: { ms: "uji", en: "test only" } });
    expect(m.image).toBe("https://x.test/art/5.svg");
    expect(m.external_url).toBe("https://x.test/p/5");
    expect(m.description).toContain("test only");
    expect(m.attributes).toContainEqual({ trait_type: "Demo", value: "yes" });
  });
});

describe("deployment file", () => {
  it("is optional until the contracts are deployed", () => {
    expect(loadDeployment(tmp, "absent.json")).toBeNull();
  });
  it("parses and checksums addresses", () => {
    const d = { packet: "0x" + "ab".repeat(20), shares: { NVDAc: "0x" + "cd".repeat(20) }, deployBlock: 5 };
    writeFileSync(join(tmp, "d.json"), JSON.stringify(d));
    const p = loadDeployment(tmp, "d.json")!;
    expect(p.deployBlock).toBe(5n);
    expect(p.packet).toBe("0xABaBaBaBABabABabAbAbABAbABabababaBaBABaB");
  });
  it("refuses broken files", () => {
    expect(() => parseDeployment({ packet: "x", shares: {}, deployBlock: 1 })).toThrow(ConfigError);
    expect(() => parseDeployment({ packet: "0x" + "ab".repeat(20), shares: {}, deployBlock: -1 })).toThrow(ConfigError);
    expect(() => parseDeployment(null)).toThrow(ConfigError);
  });
});

describe("relayer key file", () => {
  const key = generatePrivateKey();
  const address = privateKeyToAccount(key).address;
  const file = join(tmp, "key.json");
  writeFileSync(file, JSON.stringify({ address, private_key: key }));
  it("reads a key that matches config", () => {
    expect(readRelayerKey(file, address)).toBe(key);
  });
  it("refuses a key for another address without printing the key", () => {
    let message = "";
    try {
      readRelayerKey(file, "0x0000000000000000000000000000000000000001");
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/relayer key is for/);
    expect(message).not.toContain(key.slice(2));
  });
  it("refuses a file without a key", () => {
    writeFileSync(join(tmp, "bad.json"), "{}");
    expect(() => readRelayerKey(join(tmp, "bad.json"), null)).toThrow(/no valid private_key/);
  });
});

describe("rate limiter", () => {
  it("allows the configured count per hour then resets", () => {
    let t = 0;
    const r = new RateLimiter(2, () => t);
    expect([r.take("a"), r.take("a"), r.take("a"), r.take("b")]).toEqual([true, true, false, true]);
    t = 3_600_000;
    expect(r.take("a")).toBe(true);
  });
});

describe("error codes", () => {
  it("turns contract error names into snake_case", () => {
    expect(errorCode("AlreadyOpened")).toBe("already_opened");
    expect(errorCode("StillSealed")).toBe("still_sealed");
  });
});
