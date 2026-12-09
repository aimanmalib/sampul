import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LANGS, isLang, t } from "../apps/web/src/i18n/index.js";

type Tree = { [k: string]: string | Tree };
const load = (lang: string): Tree => JSON.parse(readFileSync(new URL(`../apps/web/src/i18n/${lang}.json`, import.meta.url), "utf8"));

function leaves(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(key, v);
    else for (const [kk, vv] of leaves(v, key)) out.set(kk, vv);
  }
  return out;
}
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("language files", () => {
  const ms = leaves(load("ms"));
  const en = leaves(load("en"));

  it("have the same keys in Malay and English", () => {
    expect([...ms.keys()].sort()).toEqual([...en.keys()].sort());
    expect(ms.size).toBeGreaterThan(0);
  });
  it("have no empty text", () => {
    for (const m of [ms, en]) for (const [k, v] of m) expect(v.trim(), k).not.toBe("");
  });
  it("use the same placeholders in both languages", () => {
    for (const [k, v] of ms) expect(placeholders(v), k).toEqual(placeholders(en.get(k) ?? ""));
  });
});

describe("t()", () => {
  it("fills placeholders and leaves unknown ones visible", () => {
    for (const lang of LANGS) {
      const out = t(lang, "packet.slotsLeft", { left: 3, total: 5 });
      expect(out).toContain("3");
      expect(out).toContain("5");
      expect(t(lang, "packet.slotsLeft")).toContain("{left}");
    }
  });
  it("returns the key for a missing entry", () => {
    expect(t("en", "no.such.key")).toBe("no.such.key");
    expect(t("ms", "packet")).toBe("packet");
  });
  it("knows its languages", () => {
    expect(isLang("ms")).toBe(true);
    expect(isLang("fr")).toBe(false);
  });
});

describe("project wallet roles", () => {
  // /stats shows each excluded wallet by its role through the language files, never the config's English note.
  const wallets: { role: string }[] = JSON.parse(readFileSync(new URL("../config/project-wallets.json", import.meta.url), "utf8")).wallets;
  it("every role in config/project-wallets.json has text in both languages", () => {
    expect(wallets.length).toBeGreaterThan(0);
    for (const w of wallets) for (const lang of LANGS) expect(t(lang, `stats.role.${w.role}`), `${lang}:${w.role}`).not.toBe(`stats.role.${w.role}`);
  });
});
