import nextPlugin from "@next/eslint-plugin-next";
import reactHooks from "eslint-plugin-react-hooks";

/**
 * ESLint 9 flat config (required by Next 16 — `next lint` was removed).
 * Replaces the legacy `.eslintrc.json` extends: ["next/core-web-vitals"].
 *
 * `eslint-plugin-react-hooks` ships with eslint-config-next but a flat config
 * must register each plugin explicitly, so it is declared here.
 */
const coreWebVitals = nextPlugin.configs["core-web-vitals"];

export default [
  {
    name: "staract/next-rules",
    plugins: {
      "@next/next": nextPlugin,
    },
    rules: coreWebVitals.rules,
  },
  {
    name: "staract/react-hooks",
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
  {
    name: "staract/overrides",
    rules: {
      "@next/next/no-img-element": "error",
    },
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "playwright.config.ts",
      "scripts/**",
      "next-env.d.ts",
    ],
  },
];
