// Live check after a deploy: the whole wallet-free flow on Base Sepolia, in WebKit iPhone 13.
// Phone A makes a packet (1 place, sealed until about 2 minutes ahead) -> phone B opens the shared link, sees the
// countdown, opens it after the seal -> the keepsake shows in phone B's album. Prints both transaction hashes.
//
// Both phones use fixed keys that are PROJECT WALLETS (config/project-wallets.json, role "device-test"), so the packet is
// a labelled demo and every count in /api/stats stays the same (Rules §13). The script refuses to run when either key's
// address is not listed there, and fails when an outside count moves. Keys are read from files and never printed.
//   node scripts/live-flow.mjs [base-url] [screenshot-folder]
// Keys: $SAMPUL_E2E_KEY_A / $SAMPUL_E2E_KEY_B, default ~/.config/sampul/e2e-peranti-{a,b}.key (mode 0600).
/* global document, scrollTo -- the page callbacks run in the browser */
import { readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { devices, webkit } from "@playwright/test";
import { privateKeyToAccount } from "viem/accounts";

const app = JSON.parse(readFileSync(new URL("../config/app.json", import.meta.url), "utf8"));
const wallets = JSON.parse(readFileSync(new URL("../config/project-wallets.json", import.meta.url), "utf8")).wallets;
const base = (process.argv[2] ?? app.url).replace(/\/$/, "");
const shots = process.argv[3] ?? null;
const OUTSIDE = ["senders", "recipients", "wallets", "packets", "openings"];
const SEAL_AHEAD_MS = 2 * 60_000;

/** Load a phone key; it must be a private file and its address a listed project wallet. */
export function loadPhoneKey(file, listed = wallets) {
  if ((statSync(file).mode & 0o077) !== 0) throw new Error(`${file} must be readable by its owner only (chmod 600)`);
  const key = readFileSync(file, "utf8").trim();
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error(`${file} does not hold a private key`);
  const address = privateKeyToAccount(key).address;
  if (!listed.some((w) => w.address.toLowerCase() === address.toLowerCase()))
    throw new Error(`${address} (from ${file}) is not in config/project-wallets.json; list it and deploy before the live check`);
  return { key, address };
}

/** Outside counts that moved between two /api/stats answers (must be none). */
export function movedCounts(before, after) {
  return OUTSIDE.filter((k) => before[k] !== after[k]).map((k) => `${k} ${before[k]} -> ${after[k]}`);
}

/** datetime-local value (minute precision, the browser's own clock and zone) at least `aheadMs` from now. */
const sealInputIn = (page, aheadMs) =>
  page.evaluate((ms) => {
    const d = new Date(Date.now() + ms + 60_000);
    d.setSeconds(0, 0);
    const p = (n) => String(n).padStart(2, "0");
    return { value: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`, at: d.getTime() };
  }, aheadMs);

const stats = async () => (await fetch(`${base}/api/stats`)).json();

async function phone(browser, key) {
  const context = await browser.newContext({ ...devices["iPhone 13"], locale: "ms-MY" });
  await context.addInitScript(([name, k]) => localStorage.setItem(name, k), [app.device.storageKey, key]);
  const page = await context.newPage();
  const relayed = [];
  page.on("response", async (r) => {
    if (/\/api\/relay\/(create|claim)$/.test(new URL(r.url()).pathname) && r.request().method() === "POST")
      relayed.push({ path: new URL(r.url()).pathname, status: r.status(), body: await r.json().catch(() => null) });
  });
  return { context, page, relayed };
}

const shot = async (page, name) => {
  if (!shots) return;
  await page.waitForTimeout(800);
  await page.screenshot({ path: join(shots, `sampul-hidup-aliran-${name}.png`), fullPage: true });
};
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const step = (s) => console.log(`${new Date().toISOString().slice(11, 19)}Z ${s}`);

async function main() {
  const dir = join(homedir(), ".config/sampul");
  const A = loadPhoneKey(process.env.SAMPUL_E2E_KEY_A ?? join(dir, "e2e-peranti-a.key"));
  const B = loadPhoneKey(process.env.SAMPUL_E2E_KEY_B ?? join(dir, "e2e-peranti-b.key"));
  const listed = (await stats()).excludedWallets.map((w) => w.address.toLowerCase());
  for (const p of [A, B]) if (!listed.includes(p.address.toLowerCase())) throw new Error(`${base} does not exclude ${p.address} yet; deploy first`);
  const before = await stats();
  step(`before: ${OUTSIDE.map((k) => `${k} ${before[k]}`).join(" · ")} · demo ${before.demo.packets}/${before.demo.openings}`);
  const problems = [];
  const browser = await webkit.launch();

  const a = await phone(browser, A.key);
  await a.page.goto(`${base}/buat`, { waitUntil: "load" });
  await a.page.locator('input[type="number"]').fill("1");
  await a.page.getByLabel("Pada masa ditetapkan").check();
  const seal = await sealInputIn(a.page, SEAL_AHEAD_MS);
  await a.page.getByLabel("Dimeterai hingga").fill(seal.value);
  await a.page.getByLabel("Ucapan").fill("Semakan hidup selepas deploy: sampul demo telefon ujian.");
  await a.page.getByRole("button", { name: "Buat di telefon ini" }).click();
  const done = a.page.getByRole("heading", { name: /^Sampul #\d+ sudah dimeterai\.$/ });
  await done.waitFor({ timeout: 120_000 });
  const id = (await done.innerText()).match(/#(\d+)/)[1];
  const link = await a.page.locator(".linkbox").inputValue();
  const made = a.relayed.find((r) => r.path.endsWith("/create"));
  step(`made packet #${id} by ${A.address}, tx ${made?.body?.txHash}`);
  if (!made?.body?.txHash) problems.push("no create transaction hash");
  if ((await wide(a.page)) > 0) problems.push("make page overflows sideways");
  await shot(a.page, "1-dibuat");

  const b = await phone(browser, B.key);
  await b.page.goto(link, { waitUntil: "load" });
  await b.page.waitForTimeout(2500);
  const sealedNow = Date.now() < seal.at;
  if (sealedNow && (await b.page.getByRole("button", { name: "Buka di telefon ini" }).count()))
    problems.push("open button shown while the packet is still sealed");
  await shot(b.page, "2-dimeterai");
  step(`phone B sees packet #${id} sealed until ${new Date(seal.at).toISOString()}`);
  while (Date.now() < seal.at + 5_000) await b.page.waitForTimeout(5_000);
  const open = b.page.getByRole("button", { name: "Buka di telefon ini" });
  for (let i = 0; i < 6 && !(await open.count()); i++) {
    await b.page.reload({ waitUntil: "load" });
    await b.page.waitForTimeout(5_000);
  }
  const box = await open.boundingBox();
  if (!box || box.y + box.height > b.page.viewportSize().height) problems.push("open button is not on the first screen");
  await open.click();
  await b.page.getByRole("heading", { name: /kini disimpan di telefon ini/ }).waitFor({ timeout: 120_000 });
  const opened = b.relayed.find((r) => r.path.endsWith("/claim"));
  step(`opened by ${B.address}, tx ${opened?.body?.txHash}, keepsake #${opened?.body?.keepsakeId}`);
  if (!opened?.body?.txHash) problems.push("no open transaction hash");
  await shot(b.page, "3-dibuka");

  await b.page.goto(`${base}/w`, { waitUntil: "load" });
  await b.page.getByRole("heading", { name: "Album anda" }).waitFor();
  await b.page.waitForTimeout(3000);
  const keeps = await b.page.locator(".keeps li").count();
  if (keeps < 1) problems.push("album shows no keepsake");
  await b.page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  if ((await wide(b.page)) > 0) problems.push("album overflows sideways");
  await b.page.evaluate(() => scrollTo(0, 0));
  await shot(b.page, "4-album");
  step(`album of ${B.address}: ${keeps} keepsake(s)`);
  await browser.close();

  // The server reads the chain on its own clock: wait until it has seen the opening, then compare outside counts.
  let after = await stats();
  for (let i = 0; i < 12 && after.demo.openings <= before.demo.openings; i++) {
    await new Promise((r) => setTimeout(r, 10_000));
    after = await stats();
  }
  step(`after: ${OUTSIDE.map((k) => `${k} ${after[k]}`).join(" · ")} · demo ${after.demo.packets}/${after.demo.openings}`);
  problems.push(...movedCounts(before, after).map((m) => `outside count moved: ${m}`));
  if (after.demo.packets !== before.demo.packets + 1 || after.demo.openings !== before.demo.openings + 1)
    problems.push(`demo counts did not move by one each (${before.demo.packets}/${before.demo.openings} -> ${after.demo.packets}/${after.demo.openings})`);
  console.log(problems.length ? `FAIL\n  ${problems.join("\n  ")}` : `ok packet #${id} create ${made.body.txHash} open ${opened.body.txHash}`);
  process.exit(problems.length ? 1 : 0);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
