// The read-only Bankr skill in content/bankr/: catalog shape, every route it names is a GET route the server answers, no write
// route is named, the logo is the site's own mark, and the text carries the testnet and no-rights notice.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const SLUG = "sampul";
const files: Record<string, string> = {
  "SKILL.md": read(`content/bankr/${SLUG}/SKILL.md`),
  "catalog.json": read(`content/bankr/${SLUG}/catalog.json`),
  "logo.svg": read(`content/bankr/${SLUG}/logo.svg`),
  "README-row.md": read("content/bankr/README-row.md"),
  "PR.md": read("content/bankr/PR.md"),
};
const server = read("apps/api/src/server.ts");
// GET routes as the server matches them: exact paths and /api/<name>/<param> patterns.
const exact = [...server.matchAll(/method === "GET" && path === "(\/api\/[a-z/]+)"/g)].map((m) => m[1]!);
const param = [...server.matchAll(/\/\^\\\/api\\\/([a-z]+)\\\/\(\[\^\/\]\+\)\$\//g)].map((m) => m[1]!);
const isGet = (p: string) => {
  const segs = p.replace(/\/$/, "").split("/");
  if (exact.includes(p)) return true;
  return segs.length === 4 && segs[1] === "api" && param.includes(segs[2]!) && segs[3]!.length > 0;
};

export function problems(f: Record<string, string>): string[] {
  const out: string[] = [];
  for (const [rel, body] of Object.entries(f)) {
    if (/\{\{\s*\w+\s*\}\}/.test(body)) out.push(`${rel}: unfilled slot`);
    if (/\b(AI|artificial intelligence|LLM|GPT|Claude|kecerdasan buatan)\b/.test(body)) out.push(`${rel}: names AI`);
    for (const [, m] of body.matchAll(/(POST|PUT|PATCH|DELETE) \//g)) out.push(`${rel}: names ${m}`);
    if (/\/api\/relay/.test(body)) out.push(`${rel}: names a relay route`);
    for (const [, p] of body.matchAll(/(\/api\/[A-Za-z0-9_<>/-]*)/g)) if (!isGet(p!)) out.push(`${rel}: ${p} is not a GET route`);
  }
  const skill = f["SKILL.md"] ?? "";
  const name = /^---\nname: ([^\n]+)\ndescription: .+\n---\n/.exec(skill)?.[1];
  if (name !== SLUG) out.push(`SKILL.md name ${name}`);
  if (!/Base Sepolia/.test(skill) || !/no rights in any company/.test(skill)) out.push("SKILL.md notice");
  let cat: Record<string, unknown> = {};
  try {
    cat = JSON.parse(f["catalog.json"] ?? "") as Record<string, unknown>;
  } catch {
    out.push("catalog.json is not JSON");
  }
  const keys = (o: unknown) => (o && typeof o === "object" ? Object.keys(o).sort().join(",") : "");
  if (keys(cat) !== "demo,install,logo,provider,providerUrl,schemaVersion,setup,slug") out.push("catalog.json keys");
  if (cat.schemaVersion !== 1 || cat.slug !== SLUG) out.push("schemaVersion/slug");
  if (keys(cat.demo) !== "code,language,title") out.push("demo keys");
  if (!Array.isArray(cat.setup) || cat.setup.length < 3) out.push("setup steps");
  const install = cat.install as Record<string, string> | undefined;
  if (keys(install) !== "command,repoPath,type" || install?.type !== "bankr" || install?.repoPath !== SLUG) out.push("install");
  if (!install?.command?.endsWith(`tree/main/${SLUG}`)) out.push("install.command");
  if (cat.logo !== "logo.svg" || !f["logo.svg"]?.startsWith("<svg")) out.push("logo");
  const row = f["README-row.md"] ?? "";
  if (!/^\| \[Sampul\]\(https:\/\/[^)]+\) \| \[sampul\]\(sampul\/\) \| [^|]+ \|\n$/.test(row)) out.push("README row");
  const pr = f["PR.md"] ?? "";
  if (!/^Add sampul skill: .+\n\n## /.test(pr) || /Co-Authored-By|Generated with/i.test(pr)) out.push("PR text");
  return out;
}

describe("Bankr skill content/bankr/sampul", () => {
  it("found the server's GET routes", () => {
    expect(exact).toEqual(expect.arrayContaining(["/api/stats", "/api/wall"]));
    expect(param).toEqual(expect.arrayContaining(["packet", "wallet"]));
  });
  it("has the catalog shape and names only GET routes", () => {
    expect(problems(files)).toEqual([]);
  });
  it("the logo is the site's own mark", () => {
    expect(files["logo.svg"]).toBe(read("apps/web/public/icon.svg"));
  });
  it("fails on a write route, a wrong slug, a missing notice or a trailer", () => {
    const bad = (k: string, v: string) => problems({ ...files, [k]: v });
    expect(bad("SKILL.md", `${files["SKILL.md"]}\nPOST /api/relay/claim`).length).toBeGreaterThan(0);
    expect(bad("SKILL.md", files["SKILL.md"]!.replace("name: sampul", "name: pegang"))).toContain("SKILL.md name pegang");
    expect(bad("SKILL.md", files["SKILL.md"]!.replace(/Base Sepolia/g, "Base"))).toContain("SKILL.md notice");
    expect(bad("SKILL.md", `${files["SKILL.md"]}\nGET /api/secret/1`)).toContain("SKILL.md: /api/secret/1 is not a GET route");
    expect(bad("PR.md", `${files["PR.md"]}\nCo-Authored-By: x`)).toContain("PR text");
    expect(bad("catalog.json", files["catalog.json"]!.replace('"slug": "sampul"', '"slug": "x"'))).toContain("schemaVersion/slug");
  });
});
