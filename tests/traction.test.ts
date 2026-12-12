// Traction numbers in the form come from scripts/traction.mjs: the form block is rendered from a stats reading and
// config/form.json, the "Who these are" line appears only when the owner's packet is done AND an outside opening exists,
// --form-block --out writes outside the repo only, the latest dated evidence file agrees with the form, and a live answer
// that drops a project wallet is refused. Offline: IO is passed in.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  checkStats, fieldCounts, liveUrl, main, missingExclusions, outsideRepo, renderCoreMetrics, renderEvidence, replaceFormBlock,
  shouldDisclose,
// @ts-expect-error plain ESM script without type declarations
} from "../scripts/traction.mjs";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const wallets = JSON.parse(read("config/project-wallets.json")).wallets as { address: string; role: string; label: string }[];
const reading = {
  senders: 2, recipients: 3, wallets: 4, packets: 5, openings: 6, demo: { packets: 2, openings: 1 },
  excludedWallets: wallets, syncedTo: "70358496",
};
const formCfg = JSON.parse(read("config/form.json"));
const app = JSON.parse(read("config/app.json"));
const ctx = {
  stats: reading, at: new Date("2026-12-11T13:05:00Z"), readAt: new Date("2026-12-11T13:06:00Z"), deployBlock: 69509807,
  url: "https://sampul.example", explorer: "https://explorer.example", packet: "0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5",
  template: formCfg.coreMetrics, disclose: false,
};
// Frozen copy of the reviewed field text (§6-C of the round-7 pre-submission review), numbers filled from `reading`.
const REVIEWED = [
  "Measured on 11 Dec 2026 at 13:05 UTC from the contract's events, blocks 69,509,807 to 70,358,496, with no database and no third-party analytics:",
  "- packets sent by wallets outside the project: 5",
  "- openings by wallets outside the project: 6",
  "- distinct wallets: 4",
  "- volume: test tokens only, so there is no volume in money",
  "Who these are: I made the first packet myself, from my own phone, and sent the link to my family and friends in Malaysia on 12 Dec. I asked each of them to open it once, on their own phone. No opening came from a script or from a project wallet.",
  "Project wallets are left out and listed by address. Their 2 demo packets are shown apart.",
  "Live counts: https://sampul.example/stats",
  "Chain source: https://explorer.example/address/0xBE82C5CEE5504d1C4D9BF819cC2f1f9811aA5BA5",
];
const ROOT = fileURLToPath(new URL("../", import.meta.url));
function fakeIo(stats: object, ownerDone: boolean) {
  const writes: string[] = [];
  return {
    writes,
    io: {
      stats: async () => stats, blockTime: async () => ctx.at, ownerPacketDone: () => ownerDone, now: () => ctx.readAt,
      readFile: (p: string) => readFileSync(p, "utf8"), writeFile: (p: string, _t: string) => { writes.push(p); void _t; }, log: () => {},
    },
  };
}
const opts = (io: object) => ({ root: ROOT, app, chain: { deployBlock: 69509807, packet: ctx.packet }, wallets, formCfg, io });

describe("traction reading", () => {
  it("renders the form block from the reading, under the form's length limits", () => {
    const block = renderCoreMetrics(ctx);
    expect(block).toContain("Measured on 11 Dec 2026 at 13:05 UTC");
    expect(block).toContain("blocks 69,509,807 to 70,358,496");
    expect(block).toMatch(/packets sent by wallets outside the project: 5\n- openings by wallets outside the project: 6\n- distinct wallets: 4/);
    expect(block.length).toBeLessThan(1300);
    expect(block.split(/\s+/).length).toBeLessThan(170);
  });
  it("is the reviewed text word for word, with the Who these are line only when disclosed", () => {
    expect(renderCoreMetrics({ ...ctx, disclose: true })).toBe(REVIEWED.join("\n"));
    expect(renderCoreMetrics(ctx)).toBe(REVIEWED.filter((l) => !l.startsWith("Who these are")).join("\n"));
    const withWho = renderCoreMetrics({ ...ctx, disclose: true });
    expect(withWho.length).toBeLessThan(1300);
    expect(withWho.split(/\s+/).length).toBeLessThan(170);
  });
  it("discloses only when the owner's packet is done AND an outside opening exists (both branches)", () => {
    expect(shouldDisclose({ openings: 1 }, true)).toBe(true);
    expect(shouldDisclose({ openings: 0 }, true)).toBe(false);
    expect(shouldDisclose({ openings: 3 }, false)).toBe(false);
    expect(shouldDisclose({ openings: 3 }, "yes")).toBe(false);
  });
  it("main writes the line only under both conditions (sabotage: either condition dropped -> red)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sampul-traction-"));
    try {
      const run = async (stats: object, owner: boolean) => {
        const f = fakeIo(stats, owner);
        const out = join(dir, "block.txt");
        const writes: Record<string, string> = {};
        f.io.writeFile = (p: string, t: string) => { writes[p] = t; };
        expect(await main(["--form-block", "--out", out], opts(f.io))).toBe(0);
        return writes[out];
      };
      expect(await run(reading, true)).toContain("Who these are:");
      expect(await run({ ...reading, openings: 0 }, true)).not.toContain("Who these are");
      expect(await run(reading, false)).not.toContain("Who these are");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("--form-block --out writes the block only, outside the repo, and refuses a path inside it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "sampul-traction-"));
    try {
      const out = join(dir, "sampul-core-metrics.txt");
      const f = fakeIo(reading, false);
      expect(await main(["--form-block", "--out", out], opts(f.io))).toBe(0);
      expect(f.writes).toEqual([out]);
      for (const bad of [join(ROOT, "docs/hantar/x.txt"), ROOT, "relative-inside.txt"]) {
        const g = fakeIo(reading, false);
        await expect(main(["--form-block", "--out", bad], opts(g.io))).rejects.toThrow(/outside the repo/);
        expect(g.writes).toEqual([]);
      }
      expect(() => outsideRepo(undefined, ROOT)).toThrow(/needs --out/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("the form's Live product URL is the configured site with ?lang=en", () => {
    expect(liveUrl(app, formCfg)).toBe(`${app.url}/?lang=en`);
    expect(read("docs/hantar/BORANG.md")).toMatch(new RegExp(`^## Live product URL\\n\\n${liveUrl(app, formCfg).replace(/[.?/]/g, "\\$&")}$`, "m"));
  });
  it("replaces only the Core metrics block of the form", () => {
    const form = read("docs/hantar/BORANG.md");
    const next = replaceFormBlock(form, renderCoreMetrics(ctx));
    expect(fieldCounts(next)).toContain("wallets outside the project: 5");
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
    expect(form).toContain(`packets sent by wallets outside the project: ${cell("Packets sent by real wallets")}\n`);
    expect(form).toContain(`openings by wallets outside the project: ${cell("Openings by real wallets")}\n`);
    expect(form).toContain(`distinct wallets: ${cell("Distinct wallets \\(senders and recipients\\)")}\n`);
    for (const w of wallets) expect(ev).toContain(w.address);
  });
  it("the evidence text states the counting rule and that no incentive was used", () => {
    const ev = renderEvidence(ctx);
    expect(ev).toMatch(/No reward, gift, airdrop or request for use/);
    expect(ev).toContain("| Distinct wallets (senders and recipients) | 4 |");
  });
});
