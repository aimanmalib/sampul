// Home page and /stats against the fake chain: the live count, the steps with the showcase packet in a phone frame, the six
// designs, the wall of recent openings (and its empty state), the questions, and the honest stats page. Every screen is
// checked for sideways overflow, also after scrolling to the bottom, in both languages.
import { expect, test, type Page } from "@playwright/test";
import { getAddress } from "viem";
import { attach, config, FakeChain, noOverflow } from "./fake-api.js";
import { readFileSync } from "node:fs";

const json = (f: string) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const en = json("../apps/web/src/i18n/en.json");
const ms = json("../apps/web/src/i18n/ms.json");
const wallets: { wallets: { role: string; label: string }[] } = json("../config/project-wallets.json");

// Each excluded wallet shows its role from the language file of the page, never the config's internal English note.
const firstRole = (lang: { stats: { role: Record<string, string> } }): string => {
  const role = wallets.wallets[0]?.role ?? "";
  return lang.stats.role[role] ?? `no text for role "${role}"`;
};

const VIEWER = `0x${"66".repeat(32)}` as const;
const shotDir = process.env.AUTOPILOT_BUKTI_DIR ?? "test-results/shots";
const who = (n: number) => getAddress(`0x${n.toString(16).padStart(40, "7")}`);

async function shot(page: Page, name: string) {
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${shotDir}/sampul-${test.info().project.name}-${name}.png`, fullPage: true });
}

async function fitsWhileScrolling(page: Page) {
  expect(await noOverflow(page)).toBe(true);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(200);
  expect(await noOverflow(page)).toBe(true);
  await page.evaluate(() => scrollTo(0, 0));
}

function seeded() {
  const chain = new FakeChain();
  const now = Math.floor(Date.now() / 1000);
  for (const [id, design, opens] of [["1", 0, 3], ["2", 1, 2]] as const) {
    chain.seed(
      id,
      {
        creator: who(Number(id)),
        share: config.stocks[0].address,
        amountPerSlot: (10n ** 19n).toString(),
        slots: 5,
        design,
        sealedUntil: now - 60,
        expiresAt: now + 30 * 86_400,
        claimSigner: `0x${"44".repeat(20)}`,
      },
      "Selamat Hari Raya.",
    );
    for (let k = 0; k < opens; k++)
      chain.packets.get(id)!.opens.push({ recipient: who(100 + Number(id) * 10 + k), keepsakeId: String(chain.nextKeepsake++), tx: `0x${"b".repeat(64)}` });
  }
  return chain;
}

test("home: count, steps with the live packet, designs, wall, questions", async ({ page, context }) => {
  await attach(context, seeded(), VIEWER);
  await page.goto("/");
  const line = page.locator(".statsline");
  await expect(line.locator("dd")).toHaveText(["2", "5", "7"]);
  await expect(page.getByRole("heading", { name: "Satu pautan, satu detik, satu album" })).toBeVisible();
  await expect(page.locator(".steps li")).toHaveCount(3);
  await expect(page.locator(".phone iframe")).toHaveAttribute("src", `/p/${config.home.showcasePacketId}`);
  await expect(page.locator(".designs-row li")).toHaveCount(config.designs.length);
  await expect(page.locator(".wall .keeps li")).toHaveCount(5);
  await expect(page.locator(".wall .keeps li").first()).toContainText("Sampul #2");
  const q = page.locator(".faq details").first();
  await q.locator("summary").click();
  await expect(q).toHaveAttribute("open", "");
  await fitsWhileScrolling(page);
  await page.locator(".phone").scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  await shot(page, "utama-penuh");

  await page.getByRole("button", { name: /^EN/ }).click();
  await expect(page.getByRole("heading", { name: "Just opened" })).toBeVisible();
  await fitsWhileScrolling(page);
  await shot(page, "utama-en");

  await page.getByRole("link", { name: "How it is counted" }).click();
  await expect(page.getByRole("heading", { name: "Stats" })).toBeVisible();
  await expect(page.locator(".tally dd")).toHaveText(["2", "5", "7", "2", "5"]);
  await expect(page.getByText(config.packet)).toBeVisible();
  await expect(page.locator(".facts li > span").first()).toHaveText(firstRole(en));
  await fitsWhileScrolling(page);
  await shot(page, "stats");
});

test("home: an empty wall invites the first packet; /stats loads directly", async ({ page, context }) => {
  await attach(context, new FakeChain(), VIEWER);
  await page.goto("/");
  await expect(page.getByText("Belum ada sampul dibuka lagi.")).toBeVisible();
  await expect(page.locator(".statsline dd")).toHaveText(["0", "0", "0"]);
  await fitsWhileScrolling(page);
  await page.goto("/stats");
  await expect(page.getByRole("heading", { name: "Statistik" })).toBeVisible();
  await expect(page.getByText("Blok pemasangan", { exact: true })).toBeVisible();
  const roles = page.locator(".facts li > span");
  await expect(roles.first()).toHaveText(firstRole(ms));
  for (const w of wallets.wallets) await expect(page.getByText(w.label)).toHaveCount(0);
});
