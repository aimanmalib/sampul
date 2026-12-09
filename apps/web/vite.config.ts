import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Static build served by apps/api (one container). In dev, /api, /meta and /art go to the API server on :8080.
const api = process.env.SAMPUL_API ?? "http://127.0.0.1:8080";
export default defineConfig({
  plugins: [react()],
  server: { fs: { allow: ["../.."] }, proxy: { "/api": api, "/meta": api, "/art": api } },
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
