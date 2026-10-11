import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./e2e/fixtures";

/**
 * E2E config. Assumes both servers are already running:
 *   backend  → http://localhost:8000
 *   frontend → http://localhost:3000
 *
 * Run through test:e2e:local; it owns the disposable database and both services.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  outputDir: process.env.E2E_OUTPUT_DIR,
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "desktop-light",
      use: { ...devices["Desktop Chrome"], colorScheme: "light" },
    },
    {
      name: "desktop-dark",
      use: { ...devices["Desktop Chrome"], colorScheme: "dark" },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], colorScheme: "light" },
    },
  ],
});
