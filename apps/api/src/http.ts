// Small HTTP helpers on node:http: JSON answers, bounded body reading, client IP, and static files with an SPA fallback.
import { createReadStream, existsSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join, normalize, resolve, sep } from "node:path";

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const bigintSafe = (_k: string, v: unknown) => (typeof v === "bigint" ? v.toString() : v);

export function sendJson(res: ServerResponse, status: number, body: unknown, maxAge = 0): void {
  const text = JSON.stringify(body, bigintSafe);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
    "x-content-type-options": "nosniff",
  });
  res.end(text);
}

export function sendSvg(res: ServerResponse, svg: string, maxAge: number): void {
  res.writeHead(200, {
    "content-type": "image/svg+xml; charset=utf-8",
    "cache-control": `public, max-age=${maxAge}`,
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    "x-content-type-options": "nosniff",
  });
  res.end(svg);
}

export async function readJsonBody(req: IncomingMessage, maxBytes: number): Promise<unknown> {
  if (!(req.headers["content-type"] ?? "").startsWith("application/json")) throw new HttpError(415, "bad_content_type", "send JSON");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > maxBytes) throw new HttpError(413, "too_large", "request body is too large");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new HttpError(400, "bad_json", "body is not valid JSON");
  }
}

/** Client IP. Behind the host proxy (trustProxy) the Cloudflare header, then X-Real-IP, are used; otherwise the socket. */
export function clientIp(req: IncomingMessage, trustProxy: boolean): string {
  if (trustProxy) {
    const h = req.headers["cf-connecting-ip"] ?? req.headers["x-real-ip"];
    const v = Array.isArray(h) ? h[0] : h;
    if (v) return v.trim();
  }
  return req.socket.remoteAddress ?? "unknown";
}

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

/** Serves a file from `root`; unknown paths without an extension get index.html (client routes). False = not served.
 *  `htmlHeaders` (the Content-Security-Policy and friends) are added to HTML answers only. */
export function serveStatic(root: string | null, pathname: string, res: ServerResponse, htmlHeaders: Record<string, string> = {}): boolean {
  if (!root || !existsSync(root)) return false;
  const base = resolve(root);
  let rel: string;
  try {
    rel = normalize(decodeURIComponent(pathname)).replace(/^([/\\])+/, "");
  } catch {
    return false;
  }
  let file = resolve(join(base, rel));
  if (file !== base && !file.startsWith(base + sep)) return false;
  if (!existsSync(file) || statSync(file).isDirectory()) {
    if (extname(rel) !== "") return false;
    file = join(base, "index.html");
    if (!existsSync(file)) return false;
  }
  const isHtml = file.endsWith(".html");
  // Hashed build assets are immutable; HTML must never be cached or transformed by the CDN (house rule).
  const cache = isHtml ? "no-cache, no-transform" : rel.startsWith("assets/") ? "public, max-age=31536000, immutable" : "public, max-age=3600";
  res.writeHead(200, {
    "content-type": TYPES[extname(file)] ?? "application/octet-stream",
    "cache-control": cache,
    "x-content-type-options": "nosniff",
    ...(isHtml ? htmlHeaders : {}),
  });
  createReadStream(file).pipe(res);
  return true;
}
