import { defineConfig, devices } from "@playwright/test";

/**
 * E2E config. Assumes both servers are already running:
 *   backend  → http://localhost:8000
 *   frontend → http://localhost:3000
 *
 * The suite writes to the real API, so it registers businesses and leaves them
 * behind. Run `python3 backend/scripts/purge_db.py` afterwards to return the
 * database to its empty production state.
 */
export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:3000",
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
