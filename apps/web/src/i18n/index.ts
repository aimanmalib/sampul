// Language files: every word the user sees lives in ms.json / en.json (same keys; the gate checks parity).
import en from "./en.json" with { type: "json" };
import ms from "./ms.json" with { type: "json" };

export const LANGS = ["ms", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "ms";

type Tree = { [k: string]: string | Tree };
const dictionaries: Record<Lang, Tree> = { ms, en };

export function isLang(v: unknown): v is Lang {
  return typeof v === "string" && (LANGS as readonly string[]).includes(v);
}

/** Dotted key lookup with {name} placeholders. A missing key returns the key itself so a gap is visible, never blank. */
export function t(lang: Lang, key: string, vars: Record<string, string | number> = {}): string {
  let node: string | Tree | undefined = dictionaries[lang];
  for (const part of key.split(".")) {
    node = typeof node === "object" ? node[part] : undefined;
  }
  if (typeof node !== "string") return key;
  return node.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}
