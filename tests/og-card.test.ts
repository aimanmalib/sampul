// Link preview assets: the committed card and icon are exactly what scripts/og-card.mjs draws, small enough for
// WhatsApp/Facebook previews (cards above ~300 KB show no picture), and the page head points at them.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain ESM script without type declarations
import { ogCard, touchIcon } from "../scripts/og-card.mjs";

const pub = (f: string) => readFileSync(new URL(`../apps/web/public/${f}`, import.meta.url));
const size = (png: Buffer) => [png.readUInt32BE(16), png.readUInt32BE(20)];

describe("link preview card", () => {
  it("is the generator's output, 1200x630 and under 300 KB", () => {
    const card = pub("og.png");
    expect(card.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    expect(size(card)).toEqual([1200, 630]);
    expect(card.length).toBeLessThan(300 * 1024);
    expect(Buffer.compare(card, ogCard() as Buffer), "run: node scripts/og-card.mjs").toBe(0);
  });
  it("ships a 180x180 home-screen icon from the same generator", () => {
    const icon = pub("apple-touch-icon.png");
    expect(size(icon)).toEqual([180, 180]);
    expect(Buffer.compare(icon, touchIcon() as Buffer)).toBe(0);
  });
  it("is named in the page head with absolute URLs from config", () => {
    const html = readFileSync(new URL("../apps/web/index.html", import.meta.url), "utf8");
    for (const tag of ['property="og:image" content="%SAMPUL_URL%/og.png"', 'name="twitter:card" content="summary_large_image"', 'rel="apple-touch-icon"'])
      expect(html).toContain(tag);
  });
  it("lets every crawler and preview bot read the site", () => {
    const robots = pub("robots.txt").toString();
    expect(robots).toMatch(/^User-agent: \*$/m);
    expect(robots).not.toMatch(/Disallow:\s*\/\s*$/m);
  });
});
