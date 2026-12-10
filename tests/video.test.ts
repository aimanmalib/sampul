import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Source of the demo video (scripts/video, D18). The MP4 itself lives in the owner file drop; these checks hold the parts in git.
const read = (f: string) =>
  readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
type Line = { id: string; sari: string; baca?: string };
const skrip: { baris: Line[] } = JSON.parse(read("scripts/video/skrip.json"));
const garis = JSON.parse(read("scripts/video/garis.json"));
const stage = read("scripts/video/work/stage.html");
const capture = read("scripts/video/tangkap.py");
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

describe("demo video source", () => {
  it("is a 60 to 90 second 1920x1080 film with at most 200 narrated words", () => {
    expect(garis.video.panjang).toBeGreaterThanOrEqual(60);
    expect(garis.video.panjang).toBeLessThanOrEqual(90);
    expect(garis.video.format.l.saiz).toEqual([1920, 1080]);
    expect(Object.keys(garis.video.format)).toEqual(["l"]);
    const total = skrip.baris.reduce((n, b) => n + words(b.sari), 0);
    expect(total).toBeGreaterThan(100);
    expect(total).toBeLessThanOrEqual(200);
  });

  it("scenes run back to back from 0 to the end, and every line is voiced, subtitled and starts inside a scene", () => {
    const scenes = Object.values(garis.babak) as [number, number][];
    expect(scenes[0]?.[0]).toBe(0);
    scenes.forEach(([a, b], i) => {
      expect(b).toBeGreaterThan(a);
      if (i > 0) expect(a).toBe(scenes[i - 1]?.[1]);
    });
    expect(scenes.at(-1)?.[1]).toBe(garis.video.panjang);
    const ids = skrip.baris.map((b) => b.id);
    expect(Object.keys(garis.suara)).toEqual(ids);
    expect(garis.sari_kata).toEqual(ids);
    const starts = ids.map((id) => garis.suara[id] as number);
    starts.forEach((t, i) => {
      expect(scenes.some(([a, b]) => t >= a && t < b), ids[i]).toBe(true);
      if (i > 0) expect(t).toBeGreaterThan(starts[i - 1] as number);
    });
  });

  it("says what the build is and is not: testnet, no value, no trading, no endorsement, track named", () => {
    const close = skrip.baris.at(-1);
    expect(close?.sari).toMatch(/no value/);
    expect(close?.sari).toMatch(/no trading/);
    expect(close?.sari).toContain("Meme and Community Economies");
    expect(close?.sari).toContain("sampul.sasateguh.com");
    expect(garis.teks.tutup_limits).toMatch(/testnet/i);
    expect(garis.teks.tutup_affil).toMatch(/^Not affiliated with or endorsed by Base, Coinbase, Bankr/);
  });

  it("public text names no AI, no rewards and no mainnet launch", () => {
    const text = [
      ...skrip.baris.flatMap((b) => [b.sari, b.baca ?? ""]),
      ...Object.values(garis.teks as Record<string, string>),
      read("scripts/video/kongsi.txt"),
    ].join("\n");
    expect(text).not.toMatch(/\bAI\b|artificial intelligence|generated|please try|airdrop|reward|giveaway|live on base mainnet/i);
  });

  it("the capture only reads: non-GET requests are aborted and only a project demo packet with the builder code is shown", () => {
    expect(capture).toMatch(/r\.request\.method in \("GET", "HEAD"\) else r\.abort\(\)/);
    expect(capture).toContain('assert packet["demo"] is True');
    expect(capture).toContain("project-wallets.json");
    expect(capture).toMatch(/endswith\(suffix/);
  });

  it("the stage keeps the explorer's sponsored row out of frame and reads the comparison from the README", () => {
    expect(stage).toContain("above the sponsored row");
    expect(stage).toContain("LIVE_.differs");
    expect(capture).toContain('"## How Sampul differs"');
  });
});
