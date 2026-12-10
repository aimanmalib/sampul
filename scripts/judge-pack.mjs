// Prints the judge pack: docs/judge-pack/judge-pack.html (all the text) filled with measured values, then docs/judge-pack.pdf
// (A4, two pages) through Chromium. Values come from the live /api/stats (or --stats <file>), config/app.json,
// config/sepolia.json, the Foundry test files and git; nothing is typed in by hand.
// Run on a host with Playwright's Chromium: node scripts/judge-pack.mjs [--stats file.json] [--out docs/judge-pack.pdf]
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(root, p), "utf8");
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

/** Number of Foundry test functions (unit and fuzz) in contracts/test. */
export function countForgeTests(dir = join(root, "contracts/test")) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".t.sol"))
    .reduce(
      (n, f) =>
        n +
        (
          readFileSync(join(dir, f), "utf8").match(
            /\bfunction test\w*\s*\(/g,
          ) ?? []
        ).length,
      0,
    );
}

/** Fills every {{name}}; a placeholder without a value is an error, so the PDF never prints a bare brace. */
export function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in values)) throw new Error(`judge pack: no value for {{${k}}}`);
    return String(values[k]);
  });
}

const utc = (d) => d.toISOString().slice(0, 16).replace("T", " ") + " UTC";

async function main() {
  const app = JSON.parse(read("config/app.json"));
  const chain = JSON.parse(read("config/sepolia.json"));
  const statsFile = arg("--stats");
  const stats = statsFile
    ? JSON.parse(readFileSync(statsFile, "utf8"))
    : await (await fetch(`${app.url}/api/stats`)).json();
  const git = (...a) =>
    execFileSync("git", a, { cwd: root, encoding: "utf8" }).trim();
  const first = new Date(
    git("log", "--reverse", "--format=%cI").split("\n")[0],
  );

  const req = createRequire(join(root, "apps/web/package.json"));
  const font = (pkg, file) =>
    pathToFileURL(
      join(dirname(req.resolve(`${pkg}/package.json`)), "files", file),
    ).href;
  const faces = [400, 600, 800, 900]
    .map(
      (w) =>
        `@font-face{font-family:Figtree;font-weight:${w};src:url(${font("@fontsource/figtree", `figtree-latin-${w}-normal.woff2`)})}`,
    )
    .concat(
      `@font-face{font-family:"Geist Mono";font-weight:400;src:url(${font("@fontsource/geist-mono", "geist-mono-latin-400-normal.woff2")})}`,
    )
    .join("\n");

  const html = fill(read("docs/judge-pack/judge-pack.html"), {
    base: `<base href="${pathToFileURL(join(root, "docs/judge-pack")).href}/">`,
    fontFaces: faces,
    site: app.url,
    siteHost: new URL(app.url).host,
    explorer: app.explorer,
    senders: stats.senders,
    recipients: stats.recipients,
    packets: stats.packets,
    openings: stats.openings,
    demoPackets: stats.demo.packets,
    measuredAt: utc(new Date()),
    packet: chain.packet,
    chainId: chain.chainId,
    deployBlock: chain.deployBlock,
    firstCommit:
      first.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }) +
      ", " +
      utc(first).slice(11),
    forgeTests: countForgeTests(),
    commit: git("rev-parse", "--short", "HEAD"),
  });

  const dir = mkdtempSync(join(tmpdir(), "judge-pack-"));
  try {
    const page = join(dir, "pack.html");
    writeFileSync(page, html);
    const { chromium } = await import("@playwright/test");
    const browser = await chromium.launch();
    const tab = await browser.newPage();
    await tab.goto(pathToFileURL(page).href, { waitUntil: "load" });
    await tab.evaluate("document.fonts.ready");
    const out = arg("--out") ?? join(root, "docs/judge-pack.pdf");
    await tab.pdf({
      path: out,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    if (process.env.JUDGE_PACK_PNG)
      await tab.screenshot({
        path: process.env.JUDGE_PACK_PNG,
        fullPage: true,
      });
    await browser.close();
    console.log(`judge pack: ${out}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
