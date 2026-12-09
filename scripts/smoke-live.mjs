// Live smoke check of the deployed site in WebKit iPhone 13 and Chromium 1440: pages load, no Content-Security-Policy
// violation or page error, the phone frame on the home page shows the live packet page, nothing overflows sideways.
//   node scripts/smoke-live.mjs [base-url] [screenshot-folder]
// Defaults: config/app.json url; screenshots are skipped when no folder is given.
/* global window, document -- the page.evaluate callbacks run in the browser */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, devices, webkit } from "@playwright/test";

const app = JSON.parse(readFileSync(new URL("../config/app.json", import.meta.url), "utf8"));
const base = (process.argv[2] ?? app.url).replace(/\/$/, "");
const shots = process.argv[3] ?? null;
const pages = ["/", "/stats", "/buat", `/p/${app.home.showcasePacketId ?? "1"}`];
const runs = [
  { name: "webkit-iphone13", browser: webkit, context: { ...devices["iPhone 13"] } },
  { name: "chromium-1440", browser: chromium, context: { viewport: { width: 1440, height: 900 } } },
];

let failed = 0;
for (const run of runs) {
  const browser = await run.browser.launch();
  for (const scheme of ["light", "dark"]) {
    const context = await browser.newContext({ ...run.context, colorScheme: scheme });
    const page = await context.newPage();
    const problems = [];
    page.on("console", (m) => {
      if (/content security policy|refused to/i.test(m.text())) problems.push(`console: ${m.text().slice(0, 200)}`);
    });
    page.on("pageerror", (e) => problems.push(`pageerror: ${e.message.slice(0, 200)}`));
    for (const p of pages) {
      const res = await page.goto(base + p, { waitUntil: "load", timeout: 45000 });
      await page.waitForTimeout(2500); // the home page and the album poll live data, so the network never goes idle
      if (!res || res.status() !== 200) problems.push(`${p}: HTTP ${res?.status()}`);
      await page.evaluate(() => window.scrollBy(0, 2000));
      await page.waitForTimeout(400);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (wide > 0) problems.push(`${p}: ${wide}px sideways overflow`);
      if (p === "/") {
        const frame = page.frameLocator(".phone-screen iframe, iframe").first();
        const text = await frame.locator("body").innerText({ timeout: 15000 }).catch(() => "");
        if (text.trim().length < 10) problems.push("/: phone frame shows no packet page");
      }
      if (shots) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: join(shots, `sampul-hidup-${run.name}-${scheme}${p.replace(/\//g, "-") || "-utama"}.png`) });
      }
    }
    console.log(`${run.name} ${scheme}: ${problems.length ? "FAIL\n  " + problems.join("\n  ") : "ok"}`);
    failed += problems.length;
    await context.close();
  }
  await browser.close();
}
process.exit(failed ? 1 : 0);
