import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ES module script without types
import { countForgeTests, fill } from "../scripts/judge-pack.mjs";

const read = (f: string) =>
  readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const packet: string = JSON.parse(read("config/sepolia.json")).packet;

/** The "judges" section of a README: from its heading to the next level-2 heading. */
function section(readme: string, heading: string): string {
  const start = readme.indexOf(`## ${heading}\n`);
  if (start < 0) return "";
  const next = readme.indexOf("\n## ", start + 3);
  return readme.slice(start, next < 0 ? undefined : next);
}

describe("judge path", () => {
  for (const [file, heading] of [
    ["README.md", "Judges in 2 minutes"],
    ["README.ms.md", "Juri dalam 2 minit"],
  ] as const) {
    it(`${file}: the judges section sits in the first 60 lines and names the deployed contract`, () => {
      const text = read(file);
      const line = text.split("\n").findIndex((l) => l === `## ${heading}`);
      expect(line, heading).toBeGreaterThanOrEqual(0);
      expect(line).toBeLessThan(60);
      const body = section(text, heading);
      expect(body).toContain(packet);
      expect(body).toContain(`sourcify.dev/#/lookup/${packet}`);
      expect(body).toContain("sampul.sasateguh.com/buat");
    });
    it(`${file}: the first 25 lines link the judge pack PDF`, () => {
      const head = read(file).split("\n").slice(0, 25).join("\n");
      expect(head).toMatch(/href="docs\/judge-pack\.pdf"/);
    });
  }

  it("the judge pack PDF is committed and has two pages", () => {
    const pdf = readFileSync(
      new URL("../docs/judge-pack.pdf", import.meta.url),
    ).toString("latin1");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g)?.length).toBe(2);
  });

  it("the judge pack template holds no measured numbers, only placeholders the script fills", () => {
    const html = read("docs/judge-pack/judge-pack.html");
    for (const k of [
      "senders",
      "recipients",
      "packets",
      "openings",
      "packet",
      "deployBlock",
      "forgeTests",
      "measuredAt",
    ])
      expect(html, k).toContain(`{{${k}}}`);
    expect(html).not.toContain(packet);
  });

  it("fill refuses a placeholder without a value", () => {
    expect(fill("a {{x}} b", { x: 1 })).toBe("a 1 b");
    expect(() => fill("{{missing}}", {})).toThrow(/missing/);
  });

  it("counts the Foundry tests from the test files", () => {
    expect(countForgeTests()).toBeGreaterThan(0);
  });
});
