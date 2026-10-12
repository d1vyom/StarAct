import type { Config } from "tailwindcss";

/**
 * StarAct design system — professional B2B trade tool.
 * One charcoal theme. Green marks actions; status also uses text/icons.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: '#141815', surface: '#1D1D1D', ink: '#102016', ice: '#FFFFFF', muted: '#B4BCB7', border: '#3A413D',
        primary: {
          50: '#E8F9EE', 100: '#CBF2D8', 200: '#96EAB4', 300: '#69E393',
          400: '#42DE7B', 500: '#25D162', 600: '#25D162', 700: '#42DE7B',
          800: '#64E491', 900: '#164127', 950: '#14291C',
        },
        stone: { 50: '#F5F7F6', 100: '#E9EEEB', 200: '#D4DCD6', 300: '#B4BCB7', 400: '#9FAAA3', 500: '#7C8C81', 600: '#48534B', 700: '#3A413D', 800: '#2B2B2B', 900: '#1D1D1D', 950: '#141815' },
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
        wordmark: ['var(--font-wordmark)', 'sans-serif'],
      },
      boxShadow: {
        card: "0 1px 3px 0 rgb(16 24 40 / 0.08), 0 1px 2px -1px rgb(16 24 40 / 0.08)",
      },
    },
  },
  plugins: [],
};
export default config;
