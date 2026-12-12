// The live check (scripts/live-flow.mjs) may only sign with keys that are listed project wallets, and must fail when an
// outside count moves (Rules §13: creator and team wallets are excluded).
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { privateKeyToAccount } from "viem/accounts";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { loadPhoneKey, movedCounts } from "../scripts/live-flow.mjs";

const dir = mkdtempSync(join(tmpdir(), "sampul-live-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const KEY = `0x${"5a".repeat(32)}`;
const ADDRESS = privateKeyToAccount(KEY as `0x${string}`).address;
const keyFile = (name: string, body: string, mode: number) => {
  const f = join(dir, name);
  writeFileSync(f, body);
  chmodSync(f, mode);
  return f;
};

describe("live check phone keys", () => {
  it("loads a private key file whose address is a listed project wallet", () => {
    const f = keyFile("ok.key", `${KEY}\n`, 0o600);
    expect(loadPhoneKey(f, [{ address: ADDRESS.toLowerCase() }]).address).toBe(ADDRESS);
  });
  it("refuses a key whose address is not a project wallet", () => {
    const f = keyFile("unlisted.key", KEY, 0o600);
    expect(() => loadPhoneKey(f, [{ address: "0xd727d5a7ddb28102D02482feC332FD1e760afb6F" }])).toThrow(/not in config\/project-wallets\.json/);
  });
  it("refuses a key file others can read", () => {
    const f = keyFile("open.key", KEY, 0o644);
    expect(() => loadPhoneKey(f, [{ address: ADDRESS }])).toThrow(/chmod 600/);
  });
  it("the real project-wallets.json lists two device-test phones with text for the stats page", () => {
    const wallets: { role: string }[] = JSON.parse(readFileSync(new URL("../config/project-wallets.json", import.meta.url), "utf8")).wallets;
    expect(wallets.filter((w) => w.role === "device-test")).toHaveLength(2);
  });
});

describe("outside counts", () => {
  const base = { senders: 0, recipients: 0, wallets: 0, packets: 0, openings: 0, demo: { packets: 2, openings: 0 } };
  it("demo counts may move, outside counts may not", () => {
    expect(movedCounts(base, { ...base, demo: { packets: 3, openings: 1 } })).toEqual([]);
    expect(movedCounts(base, { ...base, packets: 1, openings: 1 })).toEqual(["packets 0 -> 1", "openings 0 -> 1"]);
  });
});
