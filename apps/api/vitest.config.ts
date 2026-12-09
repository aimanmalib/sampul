import { defineConfig } from "vitest/config";

// Offline unit tests for the server (no RPC calls; chain tests on a local anvil come with the relay).
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
  },
});
