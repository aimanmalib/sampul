import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp, publicConfig, type AppDeps, type Chain } from "../src/server.js";
import { config, deployment } from "./fixtures.js";

const dist = mkdtempSync(join(tmpdir(), "sampul-dist-"));
mkdirSync(join(dist, "assets"));
writeFileSync(join(dist, "index.html"), "<!doctype html><title>app</title>");
writeFileSync(join(dist, "assets", "a1.js"), "console.log(1)");
writeFileSync(join(tmpdir(), "sampul-secret.txt"), "secret");

const note = { ms: "uji", en: "test" };

async function serve(deps: AppDeps) {
  const server = createApp(deps);
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { server, base };
}

describe("server without a deployment", () => {
  let s: Awaited<ReturnType<typeof serve>>;
  beforeAll(async () => {
    s = await serve({ config, chain: null, webDist: dist, trustProxy: false, testnetNote: note });
  });
  afterAll(() => {
    s.server.close();
    rmSync(dist, { recursive: true, force: true });
  });

  it("answers health with deployed false", async () => {
    const r = await fetch(`${s.base}/api/health`);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ status: "ok", ok: true, deployed: false, relay: false, chainId: config.app.chainId });
  });
  it("publishes the public config without secrets", async () => {
    const body = (await (await fetch(`${s.base}/api/config`)).json()) as Record<string, unknown>;
    expect(body.packet).toBeNull();
    expect((body.designs as unknown[]).length).toBe(config.designs.length);
    expect(JSON.stringify(body)).not.toMatch(/private|builderCode|relayer/i);
  });
  it("answers 503 not_deployed on chain routes and the relay", async () => {
    for (const p of ["/api/stats", "/api/wall", "/api/packet/1", "/meta/1", "/art/1.svg"]) {
      const r = await fetch(`${s.base}${p}`);
      expect([p, r.status, ((await r.json()) as { error: string }).error]).toEqual([p, 503, "not_deployed"]);
    }
    const r = await fetch(`${s.base}/api/relay/create`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(r.status).toBe(503);
  });
  it("404s unknown API routes and bad ids", async () => {
    expect((await fetch(`${s.base}/api/nope`)).status).toBe(404);
    expect((await fetch(`${s.base}/art/1.json`)).status).toBe(404);
  });
  it("serves the web app with an SPA fallback and cache headers", async () => {
    const root = await fetch(`${s.base}/`);
    expect(root.headers.get("cache-control")).toBe("no-cache, no-transform");
    const csp = root.headers.get("content-security-policy") ?? "";
    // The home page shows a live packet page inside its phone frame: framing by the same site must stay allowed.
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).toContain("frame-src 'self'");
    for (const rpc of config.app.rpc) expect(csp).toContain(new URL(rpc).origin);
    expect(root.headers.get("x-content-type-options")).toBe("nosniff");
    expect(await root.text()).toContain("<title>app</title>");
    expect(await (await fetch(`${s.base}/p/12`)).text()).toContain("<title>app</title>");
    const asset = await fetch(`${s.base}/assets/a1.js`);
    expect(asset.headers.get("cache-control")).toContain("immutable");
    expect(asset.headers.get("content-security-policy")).toBeNull();
    expect((await fetch(`${s.base}/assets/missing.js`)).status).toBe(404);
  });
  it("never serves files outside the web folder", async () => {
    for (const p of ["/..%2fsampul-secret.txt", "/%2e%2e/%2e%2e/sampul-secret.txt", "/../sampul-secret.txt"]) {
      const r = await fetch(`${s.base}${p}`);
      expect(await r.text()).not.toBe("secret");
    }
  });
});

describe("server with a chain", () => {
  const stubChain = {
    deployment,
    relayer: null,
    index: { syncedTo: 41n, created: [], opened: [], reclaimed: [], sync: async () => undefined },
    packets: { get: async () => null, token: async () => null, shareInfo: () => ({ ticker: null, symbol: null }), isProjectWallet: () => false },
  } as unknown as Chain;
  let s: Awaited<ReturnType<typeof serve>>;
  beforeAll(async () => {
    s = await serve({ config, chain: stubChain, webDist: null, trustProxy: true, testnetNote: note });
  });
  afterAll(() => s.server.close());

  it("lists test share addresses in the public config", () => {
    const pc = publicConfig({ config, chain: stubChain, webDist: null, trustProxy: false, testnetNote: note });
    expect(pc.packet).toBe(deployment.packet);
    expect(pc.stocks.every((x) => x.address !== null)).toBe(true);
  });
  it("answers stats with the excluded wallets listed", async () => {
    const body = (await (await fetch(`${s.base}/api/stats`)).json()) as { packets: number; excludedWallets: unknown[]; syncedTo: string };
    expect(body.packets).toBe(0);
    expect(body.excludedWallets.length).toBe(config.projectWallets.length);
    expect(body.syncedTo).toBe("41");
  });
  it("answers a wallet album and refuses a malformed address", async () => {
    const r = await fetch(`${s.base}/api/wallet/0x${"ab".repeat(20)}`);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ sent: [], kept: [] });
    expect((await fetch(`${s.base}/api/wallet/0x12`)).status).toBe(400);
  });
  it("answers the wall of recent openings", async () => {
    const r = await fetch(`${s.base}/api/wall`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ openings: [] });
  });
  it("publishes the deploy block and the home settings", () => {
    const pc = publicConfig({ config, chain: stubChain, webDist: null, trustProxy: false, testnetNote: note });
    expect(pc.deployBlock).toBe(Number(deployment.deployBlock));
    expect(pc.home).toEqual(config.app.home);
  });
  it("answers 404 for unknown packets and tokens", async () => {
    expect((await fetch(`${s.base}/api/packet/9`)).status).toBe(404);
    expect((await fetch(`${s.base}/meta/9`)).status).toBe(404);
  });
  it("answers relay_off without a relayer key", async () => {
    const r = await fetch(`${s.base}/api/relay/claim`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    expect(((await r.json()) as { error: string }).error).toBe("relay_off");
  });
  it("404s routes when no web build is present", async () => {
    expect((await fetch(`${s.base}/`)).status).toBe(404);
  });
});
