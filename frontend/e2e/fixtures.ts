import { expect, test as base } from "@playwright/test";

function localUrl(value: string | undefined, label: string): string {
  if (!value) throw new Error(`${label} is required; use npm run test:e2e:local`);
  const url = new URL(value);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
    throw new Error(`${label} must use an isolated loopback service`);
  }
  return url.origin;
}

export const API = localUrl(process.env.E2E_API_URL, 'E2E_API_URL');
export const BASE_URL = localUrl(process.env.E2E_BASE_URL, 'E2E_BASE_URL');
const adminToken = process.env.E2E_ADMIN_TOKEN;
const RUN = process.env.E2E_RUN_ID;
if (!adminToken || !RUN) throw new Error('Isolated E2E admin token/run ID required');
export const ADMIN_TOKEN: string = adminToken;

export const test = base.extend<{ isolation: boolean }>({
  isolation: [async ({}, use) => {
    const health = await fetch(`${API}/api/health`).then(r => r.json());
    expect(health.test_run, 'Refusing a service not owned by this test run').toBe(RUN);
    const frontend = await fetch(`${BASE_URL}/api/health`).then(r => r.json());
    expect(frontend.test_run, 'Refusing a frontend not owned by this test run').toBe(RUN);
    await use(true);
  }, { auto: true }],
});
export { expect };
