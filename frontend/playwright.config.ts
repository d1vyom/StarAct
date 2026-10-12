import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./e2e/fixtures";

/**
 * Run through test:e2e:local; it owns the disposable database and marked
 * loopback services on 13000/18000. Direct runs require those isolated markers.
 */
export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["**/managed-auth.spec.ts", "**/network-flow.spec.ts"],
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
