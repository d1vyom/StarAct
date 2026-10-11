import type { Config } from "tailwindcss";

/**
 * StarAct design system — professional B2B trade tool.
 * Palette: navy, ice blue, warm canvas and slate neutrals.
 * Light mode first; dark mode via `class` strategy (next-themes).
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: 'var(--canvas)', surface: 'var(--surface)', ink: '#071629', ice: '#eaf4ff', muted: 'var(--muted)', border: 'var(--border)',
        primary: {
          50: '#eaf4ff', 100: '#dbeafe', 200: '#bfdbfe', 300: '#93c5fd',
          400: '#60a5fa', 500: '#3b82f6', 600: '#2563eb', 700: '#1d4ed8',
          800: '#1e40af', 900: '#172d4b',
        },
        stone: { 50: '#f7f7f2', 100: '#f1f3f5', 200: '#d1d5db', 300: '#b4bac3', 400: '#858e9b', 500: '#626d7c', 600: '#4b5665', 700: '#374454', 800: '#26374b', 900: '#13243a', 950: '#071629' },
        accent: {
          50: "#fffbeb",
          100: "#fef3c7",
          500: "#f59e0b",
          600: "#d97706",
          700: "#b45309",
        },
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(16 24 40 / 0.08), 0 1px 2px -1px rgb(16 24 40 / 0.08)",
      },
    },
  },
  plugins: [],
};
export default config;
