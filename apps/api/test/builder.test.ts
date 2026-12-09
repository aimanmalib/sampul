import { describe, expect, it } from "vitest";
import { builderSuffix, suffixFor } from "../src/builder.js";

describe("ERC-8021 builder suffix", () => {
  it("encodes codes, length byte, schema 0 and the marker", () => {
    const code = "bc_abcd1234";
    const hex = Buffer.from(code).toString("hex");
    expect(builderSuffix([code])).toBe(`0x${hex}0b0080218021802180218021802180218021`);
  });
  it("joins several codes with commas", () => {
    expect(builderSuffix(["a", "b"]).startsWith(`0x${Buffer.from("a,b").toString("hex")}03`)).toBe(true);
  });
  it("refuses empty and over-long input", () => {
    expect(() => builderSuffix([""])).toThrow(/no builder code/);
    expect(() => builderSuffix(["x".repeat(256)])).toThrow(/too long/);
  });
  it("appends nothing when the configured code is null", () => {
    expect(suffixFor(null)).toBeUndefined();
    expect(suffixFor("bc_abcd1234")).toMatch(/80218021802180218021802180218021$/);
  });
});
