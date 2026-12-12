#!/usr/bin/env node
// Measures real use of Sampul and records it, so the Traction numbers in the submission form are read, never typed.
//  Reads the live `/api/stats` (counts from the contract's events, project wallets in config/project-wallets.json left
//  out) and the time of the block it was synced to, then writes:
//   - evidence/traction-<YYYYMMDD>.md: the dated record (numbers, block, block time, excluded wallets, how to re-check);
//   - the "Core metrics and analytics source" block of docs/hantar/BORANG.md, rendered from config/form.json with the
//     same numbers, and the "Live product URL" field (config/app.json url + config/form.json liveUrlLang).
//  The "Who these are" line goes in only when the owner's own-phone packet item is closed AND an outside opening exists.
//  No incentive, no outreach: this script only reads.
// Usage: node scripts/traction.mjs [--semak]                (--semak = write nothing; exit 1 when the form is behind)
//        node scripts/traction.mjs --form-block --out <file> (write the form block only, to a file OUTSIDE the repo)
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../", import.meta.url);
export const FORM_FILE = "docs/hantar/BORANG.md";
export const FIELD = "Core metrics and analytics source";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Checks the shape of an /api/stats answer; throws on anything that is not a clean reading. */
export function checkStats(s) {
  for (const k of ["senders", "recipients", "wallets", "packets", "openings"]) {
    if (!Number.isInteger(s?.[k]) || s[k] < 0) throw new Error(`stats.${k} is not a count`);
  }
  if (!Number.isInteger(s.demo?.packets) || !Number.isInteger(s.demo?.openings)) throw new Error("stats.demo is not a count");
  if (!Array.isArray(s.excludedWallets) || s.excludedWallets.length === 0) throw new Error("stats lists no excluded project wallets");
  if (!/^\d+$/.test(String(s.syncedTo ?? ""))) throw new Error("stats has no syncedTo block");
  return s;
}

/** Every project wallet in the config must be listed as excluded by the live answer (case-insensitive). */
export function missingExclusions(stats, projectWallets) {
  const listed = new Set(stats.excludedWallets.map((w) => w.address.toLowerCase()));
  return projectWallets.filter((w) => !listed.has(w.address.toLowerCase())).map((w) => w.address);
}

const day = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const hm = (d) => d.toISOString().slice(11, 16);
const thousands = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

/** True only when the owner's packet is done AND at least one wallet outside the project opened a packet. */
export function shouldDisclose(stats, ownerPacketDone) {
  return ownerPacketDone === true && stats.openings >= 1;
}

/** The form block (paste-ready, English), from config/form.json coreMetrics. `at` = time of the synced block. */
export function renderCoreMetrics({ stats, at, deployBlock, url, explorer, packet, template, disclose }) {
  const vars = {
    date: day(at), time: hm(at), deployBlock: thousands(deployBlock), block: thousands(stats.syncedTo),
    packets: stats.packets, openings: stats.openings, wallets: stats.wallets, demoPackets: stats.demo.packets,
    statsUrl: `${url}/stats`, chainUrl: `${explorer}/address/${packet}`,
  };
  return template.lines
    .filter((l) => l !== "{whoTheseAre}" || disclose)
    .map((l) => (l === "{whoTheseAre}" ? template.whoTheseAre : l))
    .map((l) => l.replace(/\{(\w+)\}/g, (m, k) => {
      if (!(k in vars)) throw new Error(`config/form.json: unknown placeholder ${m}`);
      return String(vars[k]);
    }))
    .join("\n");
}

/** The "Live product URL" value: the site in the language judges read. */
export const liveUrl = (app, form) => `${app.url}/?lang=${form.liveUrlLang}`;

/** The dated evidence file. */
export function renderEvidence({ stats, at, readAt, deployBlock, url, explorer, packet }) {
  const rows = [
    ["Packets sent by real wallets", stats.packets],
    ["Openings by real wallets", stats.openings],
    ["Distinct senders", stats.senders],
    ["Distinct recipients", stats.recipients],
    ["Distinct wallets (senders and recipients)", stats.wallets],
    ["Demo packets by project wallets (left out)", stats.demo.packets],
    ["Openings of demo packets or by project wallets (left out)", stats.demo.openings],
  ];
  return [
    `# Traction reading, ${day(at)}`,
    "",
    `Written by \`scripts/traction.mjs\` from \`${url}/api/stats\`, read at ${readAt.toISOString().slice(0, 16)}Z.`,
    `The server counts the events of the packet contract [\`${packet}\`](${explorer}/address/${packet}) on Base Sepolia (testnet)`,
    `from block ${deployBlock} (deployment) to block ${stats.syncedTo}, mined ${at.toISOString().slice(0, 16)}Z.`,
    "",
    "| Count | Value |",
    "|---|---|",
    ...rows.map(([k, v]) => `| ${k} | ${v} |`),
    "",
    "## Wallets left out of every count",
    "",
    "| Address | Role |",
    "|---|---|",
    ...stats.excludedWallets.map((w) => `| \`${w.address}\` | ${w.role} |`),
    "",
    "The list comes from `config/project-wallets.json`. A packet created by one of these wallets is a demo packet, and its",
    "openings are not counted either. `apps/api/test/stats.test.ts` fails if any wallet in that file is ever counted.",
    "",
    "No reward, gift, airdrop or request for use was made to get these numbers. Test tokens have no value.",
    "",
    `Re-check: \`curl -s ${url}/api/stats\`, or read the contract's events on the explorer link above.`,
    "",
  ].join("\n");
}

/** Replaces the fenced block under "## <FIELD>" in the form text. */
export function replaceFormBlock(form, block) {
  const re = new RegExp(`(^## ${FIELD}\\n\\n\`\`\`\\n)[\\s\\S]*?(\\n\`\`\`)`, "m");
  if (!re.test(form)) throw new Error(`${FORM_FILE} has no "${FIELD}" block`);
  return form.replace(re, (_m, a, b) => `${a}${block}${b}`);
}

/** Replaces the single line under "## Live product URL". */
export function replaceLiveUrl(form, url) {
  const re = /(^## Live product URL\n\n)[^\n]*/m;
  if (!re.test(form)) throw new Error(`${FORM_FILE} has no "Live product URL" field`);
  return form.replace(re, (_m, a) => `${a}${url}`);
}

/** The --out path for --form-block, refused when it is missing or lies inside the repo (the hand lane reads it). */
export function outsideRepo(out, root) {
  if (!out) throw new Error("--form-block needs --out <file>");
  const abs = resolve(out);
  const rel = relative(resolve(root), abs);
  if (rel === "" || (!rel.startsWith("..") && !isAbsolute(rel))) throw new Error(`--out must be outside the repo: ${abs}`);
  return abs;
}

/** The form block without its first (dated) line. */
export function fieldCounts(form) {
  const m = new RegExp(`^## ${FIELD}\\n\\n\`\`\`\\n[^\\n]*\\n([\\s\\S]*?)\\n\`\`\``, "m").exec(form);
  return m ? m[1] : null;
}

async function rpc(urls, method, params) {
  let last;
  for (const u of urls) {
    try {
      const r = await fetch(u, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15000) });
      const j = await r.json();
      if (j.result) return j.result;
      last = new Error(JSON.stringify(j.error ?? j));
    } catch (e) {
      last = e;
    }
  }
  throw last;
}

/** Asks the owner's list whether the own-phone packet item is closed (exit 0). Anything else = not done. */
function ownerPacketDone({ entry, item, checker }) {
  const file = checker.replace(/^~(?=\/)/, homedir());
  if (!existsSync(file)) return false;
  try {
    execFileSync("python3", [file, "syarat", JSON.stringify({ jenis: "kau_selesai", entri: entry, butir: item })], { stdio: "ignore", timeout: 30000 });
    return true;
  } catch {
    return false;
  }
}

/** Live IO: the deployed /api/stats, the synced block's time, the owner's list. Tests pass their own. */
export const liveIo = (app, formCfg) => ({
  async stats() {
    const r = await fetch(`${app.url}/api/stats`, { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(`/api/stats HTTP ${r.status}`);
    return r.json();
  },
  async blockTime(n) {
    const block = await rpc(app.rpc, "eth_getBlockByNumber", [`0x${BigInt(n).toString(16)}`, false]);
    return new Date(Number(BigInt(block.timestamp)) * 1000);
  },
  ownerPacketDone: () => ownerPacketDone(formCfg.ownerPacket),
  now: () => new Date(),
  readFile: (p) => readFileSync(p, "utf8"),
  writeFile: (p, text) => writeFileSync(p, text),
  log: (line) => console.log(line),
});

/** Runs one reading. Returns the exit code. `root` = repo folder (absolute path). */
export async function main(argv, { root, app, chain, wallets, formCfg, io }) {
  const readAt = io.now();
  const stats = checkStats(await io.stats());
  const missing = missingExclusions(stats, wallets);
  if (missing.length) throw new Error(`live stats do not list project wallets: ${missing.join(", ")}`);
  const at = await io.blockTime(stats.syncedTo);
  const disclose = shouldDisclose(stats, io.ownerPacketDone());
  const ctx = { stats, at, readAt, deployBlock: chain.deployBlock, url: app.url, explorer: app.explorer, packet: chain.packet,
    template: formCfg.coreMetrics, disclose };
  const block = renderCoreMetrics(ctx);
  io.log(`${day(at)} ${hm(at)} UTC block ${stats.syncedTo}: packets ${stats.packets}, openings ${stats.openings}, wallets ${stats.wallets}, demo ${stats.demo.packets}, who-these-are ${disclose ? "in" : "out"}`);
  if (argv.includes("--form-block")) {
    const i = argv.indexOf("--out");
    const out = outsideRepo(i >= 0 ? argv[i + 1] : undefined, root);
    io.writeFile(out, `${block}\n`);
    io.log(`wrote the Core metrics block to ${out}`);
    return 0;
  }
  const formPath = resolve(root, FORM_FILE);
  const form = io.readFile(formPath);
  const next = replaceLiveUrl(replaceFormBlock(form, block), liveUrl(app, formCfg));
  if (argv.includes("--semak")) {
    // The first line carries the time and block, which move on every reading; the rest and the Live URL must match.
    const stale = fieldCounts(next) !== fieldCounts(form) || next.match(/^## Live product URL\n\n.*$/m)?.[0] !== form.match(/^## Live product URL\n\n.*$/m)?.[0];
    io.log(stale ? `${FORM_FILE}: Core metrics or Live URL is behind the live reading` : `${FORM_FILE}: Core metrics and Live URL match`);
    return stale ? 1 : 0;
  }
  const evidence = `evidence/traction-${at.toISOString().slice(0, 10).replaceAll("-", "")}.md`;
  io.writeFile(formPath, next);
  io.writeFile(resolve(root, evidence), renderEvidence(ctx));
  io.log(`wrote ${FORM_FILE} and ${evidence}`);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(ROOT);
  const read = (p) => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
  const app = read("config/app.json");
  const formCfg = read("config/form.json");
  const opts = { root, app, chain: read("config/sepolia.json"), wallets: read("config/project-wallets.json").wallets, formCfg, io: liveIo(app, formCfg) };
  process.exit(await main(process.argv.slice(2), opts));
}
