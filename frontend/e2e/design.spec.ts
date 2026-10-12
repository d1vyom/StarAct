import { test, expect } from './fixtures';

test('one charcoal theme ignores system preference and stale theme storage', async ({ page }, info) => {
  for (const preference of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: preference, reducedMotion: 'reduce' });
    await page.addInitScript(value => localStorage.setItem('theme', value), preference === 'dark' ? 'light' : 'dark');
    await page.goto('/sign-in');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(20, 24, 21)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByRole('button', { name: /switch to .* mode|toggle theme/i })).toHaveCount(0);
    const button=page.getByRole('button',{name:'Sign in',exact:true});
    await expect(button).toHaveCSS('background-color','rgb(37, 209, 98)');
    await expect(button).toHaveCSS('color','rgb(16, 32, 22)');
  }
  await page.screenshot({path:info.outputPath('fixed-theme.png'),fullPage:true,animations:'disabled'});
});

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

test('primary account action stays readable in both themes and on hover', async ({ page }) => {
  await page.goto('/sign-in');
  const button=page.getByRole('button',{name:'Sign in',exact:true});
  for (const hover of [false,true]) {
    if (hover) await button.hover();
    const ratio=await button.evaluate(el => {
      const luminance=(color: string) => {
        const values=(color.match(/[\d.]+/g) || []).slice(0,3).map(Number).map(n => {const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
        return values[0]*.2126+values[1]*.7152+values[2]*.0722;
      };
      const style=getComputedStyle(el); const a=luminance(style.color), b=luminance(style.backgroundColor);
      return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
    });
    expect(ratio).toBeGreaterThanOrEqual(4.5);
  }
});
