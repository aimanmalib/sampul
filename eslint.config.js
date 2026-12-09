import js from "@eslint/js";
import tseslint from "typescript-eslint";
import globals from "globals";

export default tseslint.config(
  {
    ignores: ["**/node_modules/**", "**/dist/**", "contracts/**", "coverage/**", "dalaman/**", "state/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: "module",
      globals: { ...globals.node },
    },
  },
  {
    files: ["apps/web/src/**/*.{ts,tsx}"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    // Static look mockups (docs/rupa): plain browser scripts, not modules.
    files: ["docs/rupa/**/*.js"],
    languageOptions: { sourceType: "script", globals: { ...globals.browser } },
  },
);
