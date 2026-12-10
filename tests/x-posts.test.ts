import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Every X post the hand lane publishes is the single ```text block of a source file, posted verbatim. These checks hold the
// rules that apply to every post (hackathon rules + project bans): X weighted length within the limit, the required tag and
// hashtag, no other accounts tagged, no incentive or trading wording, no mainnet claim and no mention of AI.
const root = new URL("../", import.meta.url);
const read = (f: string) => readFileSync(new URL(f, root), "utf8");
const sources = [
  ...readdirSync(new URL("docs/bip/", root))
    .filter((f) => f.endsWith(".md"))
    .map((f) => `docs/bip/${f}`),
  "docs/hantar/pos-hantar.md",
];

export function postText(markdown: string): string {
  const blocks = [...markdown.matchAll(/```text\n([\s\S]*?)\n```/g)];
  if (blocks.length !== 1) throw new Error(`expected one text block, found ${blocks.length}`);
  return blocks[0]![1]!;
}

// X counts every link (bare domains included) as 23 characters and CJK/emoji as 2; this text is Latin only, so the rest is 1.
export function xWeightedLength(text: string): number {
  const link = /\bhttps?:\/\/\S+|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|io|xyz|org|app|dev|cash)(\/\S*)?/gi;
  const links = text.match(link) ?? [];
  const rest = text.replace(link, "");
  let n = links.length * 23;
  for (const ch of rest) n += (ch.codePointAt(0) ?? 0) > 0x10ff ? 2 : 1;
  return n;
}

const banned: [string, RegExp][] = [
  ["AI mention", /\b(AI|A\.I\.|artificial intelligence|LLM|GPT|Claude)\b/],
  ["incentive wording", /\b(please (try|click|follow)|airdrop|giveaway|reward|prize|win (a|an)|follow me|like and)\b/i],
  ["trading wording", /\b(buy|sell|swap|trade|trading)\b(?! is| on| happens)/i],
  ["mainnet claim", /\bmainnet\b/i],
  ["backing claim", /\b(partnered with|endorsed by|backed by|in partnership with|official)\b/i],
];

describe("X post sources", () => {
  it("the submission post source exists alongside the daily posts", () => {
    expect(sources).toContain("docs/hantar/pos-hantar.md");
    expect(sources.length).toBeGreaterThanOrEqual(2);
  });

  for (const f of sources) {
    it(`${f} is one post within the X limit with the required tags and no banned wording`, () => {
      const text = postText(read(f));
      expect(xWeightedLength(text), "X weighted length").toBeLessThanOrEqual(280);
      expect(text).toContain("@buildonbase");
      expect(text).toContain("#StocksMaxxing");
      expect(text.match(/@\w+/g)).toEqual(["@buildonbase"]);
      expect(text).toMatch(/Base Sepolia/);
      for (const [why, re] of banned) expect(re.test(text), `${why} in ${f}`).toBe(false);
    });
  }

  it("the submission post links the live site", () => {
    expect(postText(read("docs/hantar/pos-hantar.md"))).toMatch(/\bsampul\.sasateguh\.com\b/);
  });

  it("the length counter counts links as 23 and catches an over-long post", () => {
    expect(xWeightedLength("see sampul.sasateguh.com")).toBe(4 + 23);
    expect(xWeightedLength("x".repeat(281))).toBe(281);
    expect(() => postText("no block")).toThrow();
  });
});
