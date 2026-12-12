// HTTP routes of the Sampul server. Chain-backed routes answer 503 "not_deployed" until config/sepolia.json exists, and the
// relay answers 503 "relay_off" when no relayer key file is configured; the rest of the site keeps working.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { getAddress, isAddress, type PublicClient } from "viem";
import { albumOf } from "./album.js";
import { metadata, packetSvg } from "./art.js";
import type { ChainIndex } from "./chain-index.js";
import type { Config, Localised } from "./config.js";
import type { Deployment } from "./deployment.js";
import { cspHeader } from "./csp.js";
import { clientIp, HttpError, readJsonBody, sendJson, sendSvg, serveStatic } from "./http.js";
import type { Packets } from "./packets.js";
import { RateLimiter } from "./ratelimit.js";
import type { Relayer } from "./relay.js";
import { InputError, parseClaim, parseCreate } from "./relay-input.js";
import { computeStats } from "./stats.js";
import { wallOf } from "./wall.js";

export interface Chain {
  pub: PublicClient;
  deployment: Deployment;
  index: ChainIndex;
  packets: Packets;
  relayer: Relayer | null;
}

export interface AppDeps {
  config: Config;
  chain: Chain | null;
  webDist: string | null;
  trustProxy: boolean;
  testnetNote: Localised;
  now?: () => number;
}

const BODY_MAX = 16 * 1024;

export function publicConfig(deps: AppDeps) {
  const { app, stocks, designs } = deps.config;
  const d = deps.chain?.deployment ?? null;
  return {
    name: app.name,
    url: app.url,
    chainId: app.chainId,
    chainName: app.chainName,
    explorer: app.explorer,
    rpc: app.rpc[0] ?? null,
    limits: app.limits,
    decimals: stocks.decimals,
    packet: d?.packet ?? null,
    deployBlock: d ? Number(d.deployBlock) : null,
    home: deps.config.app.home,
    relay: deps.chain?.relayer != null,
    device: app.device,
    stocks: stocks.stocks.map((s) => ({ ...s, address: d?.shares[s.ticker] ?? null })),
    designs,
  };
}

function idParam(s: string | undefined): bigint {
  if (!s || !/^[1-9][0-9]{0,30}$/.test(s)) throw new HttpError(404, "not_found", "unknown id");
  return BigInt(s);
}

export function createApp(deps: AppDeps): Server {
  const now = deps.now ?? Date.now;
  const ipLimit = new RateLimiter(deps.config.app.relay.perIpPerHour, now);
  const walletLimit = new RateLimiter(deps.config.app.relay.perWalletPerHour, now);
  const chainCfg = deps.config.app.chain;
  const htmlHeaders = {
    "content-security-policy": cspHeader(deps.config.app.csp, deps.config.app.rpc),
    "referrer-policy": "strict-origin-when-cross-origin",
  };

  const needChain = (): Chain => {
    if (!deps.chain) throw new HttpError(503, "not_deployed", "contracts are not deployed yet");
    return deps.chain;
  };
  const needRelayer = (): { chain: Chain; relayer: Relayer } => {
    const chain = needChain();
    if (!chain.relayer) throw new HttpError(503, "relay_off", "relay is not available");
    return { chain, relayer: chain.relayer };
  };
  const limit = (req: IncomingMessage, wallet: string): void => {
    if (!ipLimit.take(`ip:${clientIp(req, deps.trustProxy)}`) || !walletLimit.take(`w:${wallet.toLowerCase()}`))
      throw new HttpError(429, "rate_limited", "too many requests, try again later");
  };
  const nowSec = () => BigInt(Math.floor(now() / 1000));

  async function route(req: IncomingMessage, res: ServerResponse, path: string): Promise<void> {
    const method = req.method ?? "GET";
    if (method === "GET" && path === "/api/health") {
      const c = deps.chain;
      return sendJson(res, 200, {
        status: "ok",
        ok: true,
        chainId: deps.config.app.chainId,
        deployed: c !== null,
        relay: c?.relayer != null,
        syncedTo: c ? c.index.syncedTo.toString() : null,
      });
    }
    if (method === "GET" && path === "/api/config") return sendJson(res, 200, publicConfig(deps), 60);
    if (method === "GET" && path === "/api/stats") {
      const chain = needChain();
      await chain.index.sync(chainCfg.statsCacheSeconds);
      return sendJson(res, 200, { ...computeStats(chain.index, deps.config.projectWallets), syncedTo: chain.index.syncedTo }, chainCfg.statsCacheSeconds);
    }
    if (method === "GET" && path === "/api/wall") {
      const chain = needChain();
      await chain.index.sync(chainCfg.packetCacheSeconds);
      const wall = wallOf(chain.index, deps.config.app.home.wallSize, chain.packets, deps.config.stocks.decimals);
      return sendJson(res, 200, { openings: wall }, chainCfg.packetCacheSeconds);
    }
    let m = /^\/api\/packet\/([^/]+)$/.exec(path);
    if (method === "GET" && m) {
      const view = await needChain().packets.get(idParam(m[1]));
      if (!view) throw new HttpError(404, "not_found", "no such packet");
      return sendJson(res, 200, view, chainCfg.packetCacheSeconds);
    }
    m = /^\/api\/wallet\/([^/]+)$/.exec(path);
    if (method === "GET" && m) {
      if (!m[1] || !isAddress(m[1], { strict: false })) throw new HttpError(400, "bad_request", "not an address");
      const chain = needChain();
      await chain.index.sync(chainCfg.packetCacheSeconds);
      return sendJson(res, 200, albumOf(chain.index, getAddress(m[1]), chain.packets, deps.config.stocks.decimals), chainCfg.packetCacheSeconds);
    }
    m = /^\/(meta|art)\/([^/]+?)(\.json|\.svg)?$/.exec(path);
    if (method === "GET" && m && (m[3] === undefined || (m[1] === "meta") === (m[3] === ".json"))) {
      const tokenId = idParam(m[2]);
      const t = await needChain().packets.token(tokenId);
      if (!t) throw new HttpError(404, "not_found", "no such token");
      const input = {
        tokenId,
        kind: t.kind,
        packetId: BigInt(t.view.id),
        design: t.design,
        symbol: t.view.share.symbol ?? "?",
        amount: t.amount,
        appName: deps.config.app.name,
      };
      if (m[1] === "art") return sendSvg(res, packetSvg(input), 300);
      const meta = metadata({ ...input, url: deps.config.app.url, sealedUntil: BigInt(t.view.sealedUntil), demo: t.view.demo, testnetNote: deps.testnetNote });
      return sendJson(res, 200, meta, 300);
    }
    if (method === "POST" && path === "/api/relay/create") {
      const { chain, relayer } = needRelayer();
      const body = await readJsonBody(req, BODY_MAX);
      const parsed = parseCreate(body, deps.config, chain.deployment, nowSec());
      limit(req, parsed.terms.creator);
      return sendJson(res, 200, await relayer.create(parsed));
    }
    if (method === "POST" && path === "/api/relay/claim") {
      const { relayer } = needRelayer();
      const parsed = parseClaim(await readJsonBody(req, BODY_MAX), deps.config, nowSec());
      limit(req, parsed.recipient);
      return sendJson(res, 200, await relayer.claim(parsed));
    }
    if (path.startsWith("/api/") || path.startsWith("/meta/") || path.startsWith("/art/")) throw new HttpError(404, "not_found", "no such route");
    if ((method === "GET" || method === "HEAD") && serveStatic(deps.webDist, path, res, htmlHeaders)) return;
    throw new HttpError(404, "not_found", "no such page");
  }

  return createServer((req, res) => {
    let path = "/";
    try {
      path = new URL(req.url ?? "/", "http://local").pathname;
    } catch {
      /* keep "/" */
    }
    route(req, res, path).catch((e: unknown) => {
      if (res.headersSent) return res.end();
      if (e instanceof HttpError) return sendJson(res, e.status, { error: e.code, message: e.message });
      if (e instanceof InputError) return sendJson(res, 400, { error: e.code, message: e.message });
      console.error(`[sampul] ${req.method} ${path}:`, e instanceof Error ? e.message : e);
      return sendJson(res, 502, { error: "chain_error", message: "the chain could not be reached, try again" });
    });
  });
}
