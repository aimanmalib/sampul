// Traction numbers in the form come from scripts/traction.mjs: the form block is rendered from a stats reading, the
// latest dated evidence file agrees with the form, and a live answer that drops a project wallet is refused. Offline.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { checkStats, fieldCounts, missingExclusions, renderCoreMetrics, renderEvidence, replaceFormBlock } from "../scripts/traction.mjs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const wallets = JSON.parse(read("config/project-wallets.json")).wallets as { address: string; role: string; label: string }[];
const reading = {
  senders: 2, recipients: 3, wallets: 4, packets: 5, openings: 6, demo: { packets: 2, openings: 1 },
  excludedWallets: wallets, syncedTo: "70358496",
};
const ctx = {
  stats: reading, at: new Date("2026-12-11T13:05:00Z"), readAt: new Date("2026-12-11T13:06:00Z"), deployBlock: 69509807,
  url: "https://sampul.example", explorer: "https://explorer.example", packet: "0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5",
};

describe("traction reading", () => {
  it("renders the form block from the reading, under the form's length limits", () => {
    const block = renderCoreMetrics(ctx);
    expect(block).toContain("Measured on 11 Dec 2026 at 13:05 UTC");
    expect(block).toContain("blocks 69,509,807 to 70,358,496");
    expect(block).toMatch(/packets sent by real wallets: 5\n- openings by real wallets: 6\n- distinct wallets: 4/);
    expect(block.length).toBeLessThan(1300);
    expect(block.split(/\s+/).length).toBeLessThan(170);
  });
  it("replaces only the Core metrics block of the form", () => {
    const form = read("docs/hantar/BORANG.md");
    const next = replaceFormBlock(form, renderCoreMetrics(ctx));
    expect(fieldCounts(next)).toContain("real wallets: 5");
    expect(next.replace(/## Core metrics[\s\S]*?\n```\n[\s\S]*?\n```/, "")).toBe(form.replace(/## Core metrics[\s\S]*?\n```\n[\s\S]*?\n```/, ""));
  });
  it("refuses a malformed reading or one without excluded wallets", () => {
    expect(() => checkStats(reading)).not.toThrow();
    expect(() => checkStats({ ...reading, packets: -1 })).toThrow();
    expect(() => checkStats({ ...reading, excludedWallets: [] })).toThrow(/excluded/);
    expect(() => checkStats({ ...reading, syncedTo: undefined })).toThrow(/syncedTo/);
  });
  it("flags a live answer that leaves a configured project wallet unlisted (sabotage)", () => {
    expect(missingExclusions(reading, wallets)).toEqual([]);
    const upper = { ...reading, excludedWallets: wallets.map((w) => ({ ...w, address: w.address.toUpperCase().replace("0X", "0x") })) };
    expect(missingExclusions(upper, wallets)).toEqual([]);
    expect(missingExclusions({ ...reading, excludedWallets: [] }, wallets)).toEqual(wallets.map((w) => w.address));
  });
  it("the latest evidence file and the form show the same counts", () => {
    const files = readdirSync(new URL("../evidence/", import.meta.url)).filter((f) => /^traction-\d{8}\.md$/.test(f)).sort();
    expect(files.length).toBeGreaterThan(0);
    const ev = read(`evidence/${files.at(-1)}`);
    const cell = (name: string) => Number(new RegExp(`^\\| ${name} \\| (\\d+) \\|$`, "m").exec(ev)?.[1]);
    const form = fieldCounts(read("docs/hantar/BORANG.md")) as string;
    expect(form).toContain(`packets sent by real wallets: ${cell("Packets sent by real wallets")}\n`);
    expect(form).toContain(`openings by real wallets: ${cell("Openings by real wallets")}\n`);
    expect(form).toContain(`distinct wallets: ${cell("Distinct wallets \\(senders and recipients\\)")}\n`);
    for (const w of wallets) expect(ev).toContain(w.address);
  });
  it("the evidence text states the counting rule and that no incentive was used", () => {
    const ev = renderEvidence(ctx);
    expect(ev).toMatch(/No reward, gift, airdrop or request for use/);
    expect(ev).toContain("| Distinct wallets (senders and recipients) | 4 |");
  });
});
