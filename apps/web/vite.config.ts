import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

// Static build served by apps/api (one container). In dev, /api, /meta and /art go to the API server on :8080.
const api = process.env.SAMPUL_API ?? "http://127.0.0.1:8080";

/** Fills %SAMPUL_*% in index.html from config/app.json (site URL) and the default language file (title, description),
 *  so link previews read the same words as the page and no URL or text lives in the HTML. */
function pageMeta(): Plugin {
  const read = (p: string) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
  return {
    name: "sampul-page-meta",
    transformIndexHtml(html) {
      const app = read("../../config/app.json");
      const ms = read("./src/i18n/ms.json");
      const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
      const vars: Record<string, string> = { URL: app.url, TITLE: ms.meta.title, DESCRIPTION: ms.meta.description };
      return html.replace(/%SAMPUL_(\w+)%/g, (m, k: string) => (k in vars ? esc(vars[k]!) : m));
    },
  };
}

export default defineConfig({
  plugins: [react(), pageMeta()],
  server: { fs: { allow: ["../.."] }, proxy: { "/api": api, "/meta": api, "/art": api } },
  build: { outDir: "dist", emptyOutDir: true, chunkSizeWarningLimit: 1200 },
});
