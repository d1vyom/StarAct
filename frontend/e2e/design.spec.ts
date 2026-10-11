import { test, expect } from './fixtures';

test.beforeEach(async ({ page }, info) => {
  if (info.project.name.includes('dark')) await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
});

test('homepage explains the whole local network and offers clear navigation', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Local connections. Real momentum.' })).toBeVisible({ timeout: 5000 });
  const primary = page.getByRole('navigation', { name: 'Primary', exact: true });
  if (await primary.isVisible()) {
    for (const name of ['Network', 'Marketplace', 'Logistics', 'How it works']) await expect(primary.getByRole('link', { name, exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('homepage.png'), fullPage: true, animations: 'disabled' });
});

test('mobile drawer returns keyboard focus and fits 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  await expect(page.getByRole('navigation', { name: 'Mobile', exact: true }).getByRole('link', { name: 'Network', exact: true })).toBeFocused({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect((await trigger.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('reduced motion and unavailable routes provide useful content', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const duration = await page.locator('h1').evaluate(el => getComputedStyle(el).animationDuration);
  expect(parseFloat(duration)).toBeLessThanOrEqual(.01);
  await page.goto('/this-route-does-not-exist');
  await expect(page.getByRole('heading', { name: 'A connection worth finding.' })).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole('link', { name: 'Back to StarAct' })).toBeVisible();
});
