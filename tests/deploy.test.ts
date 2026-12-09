import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";

const path = (f: string) => new URL(`../${f}`, import.meta.url).pathname;
const read = (f: string) => readFileSync(path(f), "utf8");

describe("deploy files", () => {
  it("compose names carry the project prefix, publish no port, run read-only and capped", () => {
    const c = read("deploy/compose.yaml");
    // On the host's shared proxy network a service name is a global alias: generic names would hijack other projects.
    const block = c.slice(c.indexOf("\nservices:"), c.indexOf("\nnetworks:"));
    const services = [...block.matchAll(/^ {2}([a-z0-9-]+):$/gm)].map((m) => m[1]);
    expect(services.length).toBeGreaterThan(0);
    for (const s of services) expect(s).toMatch(/^sampul-/);
    for (const m of c.matchAll(/container_name:\s*(\S+)/g)) expect(m[1]).toMatch(/^sampul-/);
    expect(c).not.toMatch(/^\s+ports:/m);
    expect(c).toMatch(/read_only: true/);
    expect(c).toMatch(/cpus: 0\.5/);
    expect(c).toMatch(/mem_limit: 512m/);
    expect(c).toMatch(/relayer\.json:ro/);
  });
  it("the image runs as a non-root user and never copies a key or env file", () => {
    const d = read("Dockerfile");
    expect(d).toMatch(/^USER node$/m);
    expect(d).toMatch(/^FROM node:22-alpine/m);
    expect(d).not.toMatch(/COPY[^\n]*(keys|\.env|hos\.env|dalaman|state)/);
    expect(d).not.toMatch(/^COPY \. /m);
  });
  it("the route template points at the prefixed container and fills only known placeholders", () => {
    const t = read("deploy/traefik.yaml.tmpl");
    expect(t).toContain("http://sampul-app:8080");
    expect(new Set(t.match(/@[A-Z_]+@/g))).toEqual(new Set(["@DOMAIN@", "@CERT_RESOLVER@"]));
  });
  it("deploy.sh builds through the configured builder, keeps a rollback holder and prunes only its own images", () => {
    const s = read("deploy/deploy.sh");
    expect(s).toContain("$BUILD_CMD -t \"sampul:$TAG\"");
    expect(s).toContain("HOLDER=sampul-undur");
    expect(s).toMatch(/docker create --name "\$HOLDER" --network none/);
    expect(s).toMatch(/docker images sampul /);
    expect(s).not.toMatch(/docker (image |system )?prune/);
    expect(s).not.toMatch(/cat[^\n]*KEY_FILE/);
  });
});

describe("uptime.sh", () => {
  const dir = mkdtempSync(join(tmpdir(), "sampul-uptime-"));
  const state = join(dir, "state");
  const log = join(dir, "notify.log");
  const notify = join(dir, "notify.sh");
  writeFileSync(notify, `#!/bin/sh\necho "$2 $1" >> ${log}\n`, { mode: 0o755 });
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const run = (probe: "true" | "false", now: number) => {
    // GIT_* from a hook would point at the real repository; the script needs none of the parent's git context.
    const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
    execFileSync("bash", [path("deploy/uptime.sh")], {
      env: { ...env, UPTIME_STATE: state, UPTIME_NOTIFY: notify, UPTIME_NOW: String(now), UPTIME_PROBE: probe },
    });
    let sent: string[] = [];
    try {
      sent = readFileSync(log, "utf8").trim().split("\n").filter(Boolean);
    } catch {
      /* nothing sent yet */
    }
    return sent;
  };
  const t0 = Date.UTC(2026, 11, 10, 1) / 1000;

  it("warns once after two failed runs, stays quiet while down, and says when it is back", () => {
    expect(run("false", t0)).toEqual([]);
    const afterTwo = run("false", t0 + 300);
    expect(afterTwo).toHaveLength(1);
    expect(afterTwo[0]).toMatch(/^warn .*down for two checks/);
    expect(run("false", t0 + 600)).toHaveLength(1);
    const back = run("true", t0 + 900);
    expect(back).toHaveLength(2);
    expect(back[1]).toMatch(/^info .*back up/);
    expect(readFileSync(state, "utf8").split("\n")[0]).toBe("up 0");
  });
});
