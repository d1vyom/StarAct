import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./e2e/fixtures";

/**
 * Run through test:e2e:local; it owns the disposable database and marked
 * loopback services on 13000/18000. Direct runs require those isolated markers.
 */
export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["**/managed-auth.spec.ts", "**/network-flow.spec.ts", "**/marketplace-photos-auth.spec.ts"],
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
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, colorScheme: "dark" },
    },
    {
      name: "tablet",
      use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, colorScheme: "light" },
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, colorScheme: "light" },
    },
  ],
});
