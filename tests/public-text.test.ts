import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Text people read (language files, festive designs, READMEs) must not ask for clicks, promise rewards or claim backing.
const files = ["apps/web/src/i18n/ms.json", "apps/web/src/i18n/en.json", "config/designs.json", "README.md", "README.ms.md"];
const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

const banned: [string, RegExp][] = [
  ["incentive wording", /\b(please (try|click|follow)|airdrop|giveaway|reward|win (a|an)|cuba sekarang|ganjaran|hadiah wang)\b/i],
  ["trading wording", /\b(buy now|swap|trade now|beli sekarang|tukar token)\b/i],
];
// Backing claims are checked per sentence: a sentence that denies them ("not affiliated with or endorsed by …") is fine.
const backing = /\b(in partnership with|partnered with|endorsed by|backed by|official (base|coinbase) )/i;
const denial = /\b(not|no|never|tidak|bukan|tiada)\b/i;

describe("public text", () => {
  for (const f of files) {
    it(`${f} has no incentive, trading or backing claims`, () => {
      const text = read(f);
      for (const [why, re] of banned) expect(re.test(text), `${why} in ${f}`).toBe(false);
      const claims = text.split(/(?<=[.!?])\s+|\n/).filter((s) => backing.test(s) && !denial.test(s));
      expect(claims, `backing claims in ${f}`).toEqual([]);
    });
  }
  it("both language files carry the testnet and no-rights disclaimer", () => {
    const ms = JSON.parse(read(files[0]!)).disclaimer.full as string;
    const en = JSON.parse(read(files[1]!)).disclaimer.full as string;
    expect(ms).toMatch(/Base Sepolia/);
    expect(ms).toMatch(/tidak memberi apa-apa hak/);
    expect(en).toMatch(/Base Sepolia/);
    expect(en).toMatch(/no rights/);
  });
});
