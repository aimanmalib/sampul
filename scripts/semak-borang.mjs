#!/usr/bin/env node
// Checks docs/hantar/BORANG.md before it is pasted into the submission form.
//  - The GitHub repo is private until the submission gate opens it, so no link to it may appear in the form while
//    `gh repo view` reports anything other than PUBLIC (a private link shows judges a 404).
//  - With --teks <file> (the reviewed submission text, kept outside the repo), every fenced block of the Sampul section
//    that the form pastes as written must match that text word for word.
// Usage: node scripts/semak-borang.mjs [--teks <file>]   (exit 0 = clean; problems are printed one per line)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const REPO = "aimanmalib/sampul";
const repoLink = /github\.com\/aimanmalib\/sampul\b/i;

/** Problems with repo links in the form text, given the repo visibility reported by GitHub. */
export function repoLinkProblems(text, visibility) {
  if (visibility === "PUBLIC") return [];
  return text
    .split("\n")
    .map((line, i) => (repoLink.test(line) ? `line ${i + 1}: links the ${visibility.toLowerCase()} repo ${REPO}` : null))
    .filter(Boolean);
}

/** Fenced block that directly follows a "## <field>" heading in BORANG.md. */
export function fieldBlock(text, field) {
  const m = new RegExp(`^## ${field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\n\\n(?:\`\`\`\\n([\\s\\S]*?)\\n\`\`\`|([^\\n]+))`, "m").exec(text);
  return m ? (m[1] ?? m[2]) : null;
}

/** Form fields whose value must equal the reviewed text, mapped to the heading the reviewed text uses. */
export const VERBATIM = { "One liner": "One liner", "Project Details": "Project Details", "Support needed": "Support needed" };

/** Fenced blocks under "**<heading>**" lines inside the Sampul section of the reviewed text. */
export function reviewedBlocks(text) {
  const start = text.search(/^### Sampul\b/m);
  if (start < 0) return {};
  const rest = text.slice(start + 1);
  const end = rest.search(/^### /m);
  const section = end < 0 ? rest : rest.slice(0, end);
  const out = {};
  for (const m of section.matchAll(/^\*\*([^*]+)\*\*[^\n]*\n```\n([\s\S]*?)\n```/gm)) out[m[1].trim()] = m[2];
  return out;
}

export function verbatimProblems(form, reviewed) {
  const blocks = reviewedBlocks(reviewed);
  const problems = [];
  for (const [field, heading] of Object.entries(VERBATIM)) {
    const want = blocks[heading];
    if (want === undefined) problems.push(`reviewed text has no "${heading}" block`);
    else if (fieldBlock(form, field) !== want) problems.push(`"${field}" differs from the reviewed text`);
  }
  return problems;
}

function visibilityNow() {
  try {
    return execFileSync("gh", ["repo", "view", REPO, "--json", "visibility", "-q", ".visibility"], { encoding: "utf8" }).trim() || "UNKNOWN";
  } catch {
    return "UNKNOWN"; // no gh or no network: treat as not public
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const form = readFileSync(new URL("../docs/hantar/BORANG.md", import.meta.url), "utf8");
  const visibility = visibilityNow();
  const problems = repoLinkProblems(form, visibility);
  const i = process.argv.indexOf("--teks");
  if (i > 0) problems.push(...verbatimProblems(form, readFileSync(process.argv[i + 1], "utf8")));
  for (const p of problems) console.error(p);
  console.log(`BORANG.md: repo ${visibility}, ${problems.length} problem(s)`);
  process.exit(problems.length ? 1 : 0);
}
