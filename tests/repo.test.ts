import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

describe("repository hygiene", () => {
  it(".gitignore keeps internal notes, state, keys and env files out", () => {
    const lines = read(".gitignore").split("\n").map((l) => l.trim());
    for (const want of ["/dalaman/", "/state/", "keys/", ".env", "deploy/hos.env", "node_modules/"]) expect(lines, want).toContain(want);
  });
  it(".dockerignore keeps the same things out of the image", () => {
    const lines = read(".dockerignore").split("\n").map((l) => l.trim());
    for (const want of ["dalaman/", "state/", "keys/", ".env", "deploy/hos.env"]) expect(lines, want).toContain(want);
  });
  it(".env.example holds no real key", () => {
    expect(read(".env.example")).not.toMatch(/0x[0-9a-fA-F]{64}/);
  });
});
