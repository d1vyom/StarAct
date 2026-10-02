import type { Config } from "tailwindcss";

/**
 * StarAct design system — professional B2B trade tool.
 * Clean palette: deep teal primary + warm amber accent + stone neutrals.
 * Light mode first; dark mode via `class` strategy (next-themes).
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#effaf8",
          100: "#d7f0ec",
          200: "#b0e0d9",
          300: "#7dc9be",
          400: "#47ada1",
          500: "#269186",
          600: "#0f766e",
          700: "#0f5f59",
          800: "#114e49",
          900: "#13413d",
        },
        accent: {
          50: "#fffbeb",
          100: "#fef3c7",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(16 24 40 / 0.08), 0 1px 2px -1px rgb(16 24 40 / 0.08)",
      },
    },
  },
  plugins: [],
};
export default config;
