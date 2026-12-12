// Make a packet -> open it from another wallet with the shared link -> the keepsake shows in the album.
// Every signature is checked by the fake API (e2e/fake-api.ts). Screens are captured for review on every project.
import { expect, test, type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { attach, attachDevice, FakeChain, noOverflow } from "./fake-api.js";

const CREATOR = `0x${"11".repeat(32)}` as const;
const OPENER = `0x${"22".repeat(32)}` as const;
const PHONE_A = `0x${"33".repeat(32)}` as const;
const PHONE_B = `0x${"44".repeat(32)}` as const;
const shotDir = process.env.AUTOPILOT_BUKTI_DIR ?? "test-results/shots";

async function shot(page: Page, name: string) {
  // Let the canvas world paint a few frames first.
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${shotDir}/sampul-${test.info().project.name}-${name}.png`, fullPage: true });
}

const newContext = (browser: Browser, baseURL: string | undefined) =>
  browser.newContext({ ...(test.info().project.use as BrowserContextOptions), baseURL: baseURL ?? "" });

async function connect(page: Page) {
  await page.getByRole("button", { name: /Sambung dompet|Connect wallet|Guna dompet saya|Use my wallet/ }).click();
  const list = page.locator(".wallets button");
  if (await list.count()) await list.first().click();
}

test("make, open with the link, see the keepsake", async ({ browser, baseURL }) => {
  const chain = new FakeChain();
  const a = await newContext(browser, baseURL);
  await attach(a, chain, CREATOR);
  const page = await a.newPage();

  await page.goto("/buat");
  await expect(page.getByRole("heading", { name: "Buat sampul" })).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, "buat");
  await page.getByText("Tahun Baru Cina").first().click();
  await page.getByLabel("Bilangan bahagian").fill("3");
  await page.getByLabel("Boleh dibuka segera").check();
  await connect(page);
  await page.getByRole("button", { name: "Meterai dan tandatangan" }).click();
  await expect(page.getByRole("heading", { name: "Sampul #1 sudah dimeterai." })).toBeVisible();
  expect(chain.errors).toEqual([]);
  const link = await page.locator(".linkbox").inputValue();
  expect(link).toMatch(/\/p\/1#k=0x[0-9a-f]{64}$/);
  await expect(page.getByRole("link", { name: "Kongsi di WhatsApp" })).toHaveAttribute("href", /wa\.me/);
  expect(await noOverflow(page)).toBe(true);
  await shot(page, "siap");

  // Another person, another wallet, opens the shared link.
  const b = await newContext(browser, baseURL);
  const opener = await attach(b, chain, OPENER);
  const p2 = await b.newPage();
  await p2.goto(new URL(link).pathname + new URL(link).hash);
  await expect(p2.getByRole("heading", { name: /Sampul #1/ })).toBeVisible();
  await expect(p2.getByText("0 daripada 3 tingkap menyala").first()).toBeVisible();
  await connect(p2);
  await p2.getByRole("button", { name: "Buka sampul" }).click();
  await expect(p2.getByRole("heading", { name: /kini dalam dompet anda/ })).toBeVisible();
  expect(chain.errors).toEqual([]);
  expect(chain.packets.get("1")!.opens.map((o) => o.recipient)).toEqual([opener]);
  expect(await noOverflow(p2)).toBe(true);
  await p2.waitForTimeout(1200);
  await shot(p2, "dibuka");

  await p2.getByRole("link", { name: "Lihat album anda" }).click();
  await expect(p2.getByRole("heading", { name: "Album anda" })).toBeVisible();
  await expect(p2.locator(".keeps li")).toHaveCount(1);
  expect(await noOverflow(p2)).toBe(true);
  await shot(p2, "album");
  await a.close();
  await b.close();
});

test("without a wallet: make on one phone, open on another, keepsake in that phone's album", async ({ browser, baseURL }) => {
  const chain = new FakeChain();
  const a = await newContext(browser, baseURL);
  const maker = await attachDevice(a, chain, PHONE_A);
  const page = await a.newPage();
  await page.goto("/buat");
  await page.getByLabel("Boleh dibuka segera").check();
  // A full-length greeting: the open button must still reach the first screen below it.
  await page.getByLabel("Ucapan").fill("Selamat hari jadi, Mak Long! Semoga sihat selalu dan murah rezeki. Ini sedikit hadiah dari kami semua di KL.");
  // The wallet path stays visible beside the wallet-free button.
  await expect(page.getByRole("button", { name: "Guna dompet saya" })).toBeVisible();
  await expect(page.getByText("telefon ini menyimpan kunci Sampul sendiri")).toBeVisible();
  expect(await noOverflow(page)).toBe(true);
  await shot(page, "buat-telefon");
  await page.getByRole("button", { name: "Buat di telefon ini" }).click();
  await expect(page.getByRole("heading", { name: "Sampul #1 sudah dimeterai." })).toBeVisible();
  expect(chain.errors).toEqual([]);
  expect(chain.packets.get("1")!.terms.creator).toBe(maker);
  const link = await page.locator(".linkbox").inputValue();

  const b = await newContext(browser, baseURL);
  const phoneB = await attachDevice(b, chain, PHONE_B);
  const p2 = await b.newPage();
  await p2.goto(new URL(link).pathname + new URL(link).hash);
  // A first-time visitor on an iPhone 13 sees the open button without scrolling.
  if (test.info().project.name === "webkit-iphone13") {
    const box = await p2.getByRole("button", { name: "Buka di telefon ini" }).boundingBox();
    const vh = p2.viewportSize()!.height;
    await p2.screenshot({ path: `${shotDir}/sampul-webkit-iphone13-buka-skrin-pertama.png` });
    expect(box && box.y + box.height).toBeLessThanOrEqual(vh);
  }
  await p2.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect(p2.getByRole("button", { name: "Guna dompet saya" })).toBeVisible();
  expect(await noOverflow(p2)).toBe(true);
  await shot(p2, "buka-telefon");
  await p2.getByRole("button", { name: "Buka di telefon ini" }).click();
  await expect(p2.getByRole("heading", { name: /kini disimpan di telefon ini/ })).toBeVisible();
  expect(chain.errors).toEqual([]);
  expect(chain.packets.get("1")!.opens.map((o) => o.recipient)).toEqual([phoneB]);

  // The key survives a reload: the page still knows this phone opened it.
  await p2.reload();
  await expect(p2.getByRole("heading", { name: /kini disimpan di telefon ini/ })).toBeVisible();
  await p2.getByRole("link", { name: "Lihat album anda" }).click();
  await expect(p2.getByRole("heading", { name: "Album anda" })).toBeVisible();
  await expect(p2.locator(".keeps li")).toHaveCount(1);
  expect(await noOverflow(p2)).toBe(true);
  await shot(p2, "album-telefon");
  await a.close();
  await b.close();
});

test("a sealed packet counts down and cannot be opened; English and the menu fit", async ({ browser, baseURL }) => {
  const chain = new FakeChain();
  const now = Math.floor(Date.now() / 1000);
  const cfg = (await import("./fake-api.js")).config;
  chain.seed(
    "1",
    {
      creator: `0x${"33".repeat(20)}`,
      share: cfg.stocks[0].address,
      amountPerSlot: (10n ** 19n).toString(),
      slots: 12,
      design: 0,
      sealedUntil: now + 2 * 86_400 + 3600,
      expiresAt: now + 40 * 86_400,
      claimSigner: `0x${"44".repeat(20)}`,
    },
    "Selamat Hari Raya. Maaf zahir dan batin.",
  );
  const ctx = await newContext(browser, baseURL);
  await attach(ctx, chain, OPENER);
  const page = await ctx.newPage();
  await page.goto("/p/1#k=0x" + "55".repeat(32));
  await expect(page.locator(".countdown b")).toHaveText(/^2h \d\d:\d\d:\d\d$/);
  await expect(page.getByRole("button", { name: "Buka sampul" })).toHaveCount(0);
  expect(await noOverflow(page)).toBe(true);
  await shot(page, "dimeterai");
  await page.getByRole("button", { name: /^EN/ }).click();
  await expect(page.getByText("Sealed", { exact: true })).toBeVisible();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  expect(await noOverflow(page)).toBe(true);
  await page.goto("/w");
  await expect(page.getByRole("heading", { name: "Your album" })).toBeVisible();
  await page.goto("/");
  expect(await noOverflow(page)).toBe(true);
  await shot(page, "utama");
  await ctx.close();
});
