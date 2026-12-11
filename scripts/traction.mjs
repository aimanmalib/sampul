#!/usr/bin/env node
// Measures real use of Sampul and records it, so the Traction numbers in the submission form are read, never typed.
//  Reads the live `/api/stats` (counts from the contract's events, project wallets in config/project-wallets.json left
//  out) and the time of the block it was synced to, then writes:
//   - evidence/traction-<YYYYMMDD>.md: the dated record (numbers, block, block time, excluded wallets, how to re-check);
//   - the "Core metrics and analytics source" block of docs/hantar/BORANG.md, rendered from the same numbers.
//  No incentive, no outreach: this script only reads.
// Usage: node scripts/traction.mjs [--semak]   (--semak = write nothing; exit 1 when the form block is not the latest reading)
import { readFileSync, writeFileSync } from "node:fs";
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

/** The form block (paste-ready, English). `at` = time of the synced block. */
export function renderCoreMetrics({ stats, at, deployBlock, url, explorer, packet }) {
  return [
    `Measured on ${day(at)} at ${hm(at)} UTC from the contract's events, blocks ${thousands(deployBlock)} to ${thousands(stats.syncedTo)}, with no database and no third-party analytics:`,
    `- packets sent by real wallets: ${stats.packets}`,
    `- openings by real wallets: ${stats.openings}`,
    `- distinct wallets: ${stats.wallets}`,
    "- volume: test tokens only, so there is no volume in money",
    `Project wallets are left out and listed by address. Their ${stats.demo.packets} demo packets are shown apart.`,
    `Live counts: ${url}/stats`,
    `Chain source: ${explorer}/address/${packet}`,
  ].join("\n");
}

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

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const read = (p) => JSON.parse(readFileSync(new URL(p, ROOT), "utf8"));
  const app = read("config/app.json");
  const chain = read("config/sepolia.json");
  const wallets = read("config/project-wallets.json").wallets;
  const readAt = new Date();
  const r = await fetch(`${app.url}/api/stats`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`/api/stats HTTP ${r.status}`);
  const stats = checkStats(await r.json());
  const missing = missingExclusions(stats, wallets);
  if (missing.length) throw new Error(`live stats do not list project wallets: ${missing.join(", ")}`);
  const block = await rpc(app.rpc, "eth_getBlockByNumber", [`0x${BigInt(stats.syncedTo).toString(16)}`, false]);
  const at = new Date(Number(BigInt(block.timestamp)) * 1000);
  const ctx = { stats, at, readAt, deployBlock: chain.deployBlock, url: app.url, explorer: app.explorer, packet: chain.packet };
  const formPath = new URL(FORM_FILE, ROOT);
  const form = readFileSync(formPath, "utf8");
  const next = replaceFormBlock(form, renderCoreMetrics(ctx));
  const evidence = `evidence/traction-${at.toISOString().slice(0, 10).replaceAll("-", "")}.md`;
  console.log(`${day(at)} ${hm(at)} UTC block ${stats.syncedTo}: packets ${stats.packets}, openings ${stats.openings}, wallets ${stats.wallets}, demo ${stats.demo.packets}`);
  if (process.argv.includes("--semak")) {
    // The first line carries the time and block, which move on every reading; the counts below it must match.
    const stale = fieldCounts(next) !== fieldCounts(form);
    console.log(stale ? `${FORM_FILE}: Core metrics is behind the live reading` : `${FORM_FILE}: Core metrics matches the live counts`);
    process.exit(stale ? 1 : 0);
  }
  writeFileSync(formPath, next);
  writeFileSync(new URL(evidence, ROOT), renderEvidence(ctx));
  console.log(`wrote ${FORM_FILE} and ${evidence}`);
}
