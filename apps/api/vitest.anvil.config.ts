import { defineConfig } from "vitest/config";

// Chain tests on a local anvil (Foundry) against the compiled contracts in contracts/out (run `forge build` first).
// Run by scripts/gerbang-ujian.sh after the Foundry step; Depot CI installs Foundry.
export default defineConfig({
  test: {
    include: ["test-anvil/**/*.test.ts"],
    environment: "node",
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
