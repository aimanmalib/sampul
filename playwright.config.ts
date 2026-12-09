import { defineConfig, devices } from "@playwright/test";

// Browser tests of the web app (apps/web/dist, built first) against a fake API in each test (e2e/fake-api.ts):
// no chain and no network. WebKit iPhone 13 + 320 px phone + Chromium desktop.
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:4173", trace: "off" },
  webServer: {
    command: "pnpm --filter web preview",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: "webkit-iphone13", use: { ...devices["iPhone 13"] } },
    { name: "webkit-320", use: { ...devices["iPhone SE"], viewport: { width: 320, height: 640 } } },
    { name: "chromium-desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
});
