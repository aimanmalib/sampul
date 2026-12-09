import { describe, expect, it } from "vitest";
import { cspHeader } from "../src/csp.js";

describe("cspHeader", () => {
  it("joins directives in order and adds each RPC origin once to connect-src", () => {
    const h = cspHeader({ "default-src": ["'self'"], "connect-src": ["'self'"], "upgrade-insecure-requests": [] }, [
      "https://rpc.one.test/path?key=x",
      "https://rpc.one.test/other",
      "not a url",
      "wss://socket.test",
    ]);
    expect(h).toBe("default-src 'self'; connect-src 'self' https://rpc.one.test; upgrade-insecure-requests");
  });
  it("creates connect-src when the config has none and leaves the input untouched", () => {
    const d = { "default-src": ["'none'"] };
    expect(cspHeader(d, ["https://a.test"])).toBe("default-src 'none'; connect-src 'self' https://a.test");
    expect(d).toEqual({ "default-src": ["'none'"] });
  });
});
