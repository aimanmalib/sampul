// Content-Security-Policy for HTML pages. The directives live in config/app.json `csp`; every RPC origin the web app
// reads the chain through (config rpc[]) is added to connect-src once, so changing an RPC never needs a code change.

/** Origin of an http(s) URL, or null for anything else. */
function origin(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.origin : null;
  } catch {
    return null;
  }
}

/** One header value: directives in config order, each RPC origin appended once to connect-src. */
export function cspHeader(directives: Record<string, string[]>, rpcUrls: readonly string[] = []): string {
  const d: Record<string, string[]> = Object.fromEntries(Object.entries(directives).map(([k, v]) => [k, [...v]]));
  const connect = (d["connect-src"] ??= ["'self'"]);
  for (const url of rpcUrls) {
    const o = origin(url);
    if (o && !connect.includes(o)) connect.push(o);
  }
  return Object.entries(d)
    .map(([k, v]) => (v.length ? `${k} ${v.join(" ")}` : k))
    .join("; ");
}
