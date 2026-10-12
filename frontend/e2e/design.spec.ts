import { test, expect } from './fixtures';

test('one charcoal theme ignores system preference and stale theme storage', async ({ page }, info) => {
  const runtimeErrors:string[]=[];page.on('pageerror',e=>runtimeErrors.push(e.message));
  if(info.project.name==='mobile')await page.setViewportSize({width:393,height:855});
  for (const preference of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: preference, reducedMotion: 'reduce' });
    await page.addInitScript(value => localStorage.setItem('theme', value), preference === 'dark' ? 'light' : 'dark');
    await page.goto('/sign-in');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(20, 24, 21)');
    await expect(page.locator('body')).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(page.getByRole('button', { name: /switch to .* mode|toggle theme/i })).toHaveCount(0);
    const button=page.getByRole('button',{name:'Log in',exact:true});
    await expect(button).toHaveCSS('background-color','rgb(37, 209, 98)');
    await expect(button).toHaveCSS('color','rgb(16, 32, 22)');
  }
  const families=await page.evaluate(()=>({logo:getComputedStyle(document.querySelector('header a')!).fontFamily,body:getComputedStyle(document.body).fontFamily,input:getComputedStyle(document.querySelector('input')!).fontFamily}));
  expect(families.logo).not.toBe(families.body);
  expect(families.input).toBe(families.body);
  expect(parseFloat(await page.locator('header a').first().evaluate(el=>getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(22);
  if(info.project.name==='mobile')expect((await page.getByRole('heading',{name:'Welcome back.',exact:true}).boundingBox())!.y).toBeLessThanOrEqual(210);
  await page.evaluate(()=>document.fonts.ready);
  expect(runtimeErrors).toEqual([]);
  await page.screenshot({path:info.outputPath('fixed-theme.png'),fullPage:true,animations:'disabled'});
});


test('homepage explains the whole local network and offers clear navigation', async ({ page }, info) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Local business. Better connected.' })).toBeVisible({ timeout: 5000 });
  const primary = page.getByRole('navigation', { name: 'Primary', exact: true });
  if (await primary.isVisible()) {
    for (const name of ['Businesses', 'Marketplace', 'Logistics', 'How it works']) await expect(primary.getByRole('link', { name, exact: true })).toBeVisible();
    await expect(page.locator('header').getByRole('link', {name:'Log in',exact:true})).toBeVisible();
    await expect(page.locator('header').getByRole('link', {name:'Register',exact:true})).toBeVisible();
  }
  await expect(page.locator('header').getByRole('link',{name:'StarAct home'})).toHaveText('STARACT');
  await expect(page.locator('header').getByRole('link',{name:'StarAct home'}).locator('svg')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: info.outputPath('homepage.png'), fullPage: true, animations: 'disabled' });
});

test('mobile drawer returns keyboard focus and fits 390px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open menu' });
  await trigger.click();
  await expect(page.getByRole('navigation', { name: 'Mobile', exact: true }).getByRole('link', { name: 'Businesses', exact: true })).toBeFocused({ timeout: 5000 });
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  expect((await trigger.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('responsive navigation keeps nested destinations and bottom content reachable', async ({page}) => {
  for (const width of [360,390,768,1024,1440]) {
    await page.setViewportSize({width,height:900});
    await page.goto('/businesses/999999');
    const nav=page.getByRole('navigation',{name:width<1024?'Quick navigation':'Primary',exact:true});
    await expect(nav.getByRole('link',{name:'Businesses',exact:true})).toHaveAttribute('aria-current','page');
    if(width<1024) {
      await expect(nav.getByRole('link')).toHaveCount(5);
      const last=page.locator('footer').getByRole('link',{name:'Team',exact:true});
      await last.focus();
      const bottom=(await nav.boundingBox())!.y;
      expect((await last.boundingBox())!.y+(await last.boundingBox())!.height).toBeLessThanOrEqual(bottom);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  // A 720px CSS viewport is the reflow equivalent of a 1440px screen at 200% zoom.
  await page.setViewportSize({width:720,height:450});
  await page.goto('/');
  await expect(page.getByRole('navigation',{name:'Quick navigation'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

test('signed-in header opens the existing workspace', async ({page}) => {
  await page.route('**/api/session',route=>route.fulfill({json:{user:{id:'test-display-only',email:'example@example.test'},csrfToken:'test',configured:true}}));
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/');
  await expect(page.locator('header').getByRole('link',{name:'Your workspace',exact:true})).toBeVisible();
  await expect(page.locator('header').getByRole('link',{name:'Your workspace',exact:true})).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await expect(page.locator('header').getByRole('button',{name:'Account menu'})).toBeVisible();
  await expect(page.locator('header').getByRole('link',{name:'Register',exact:true})).toHaveCount(0);
  const menu=page.locator('header').getByRole('button',{name:'Account menu'});
  await menu.click();await page.keyboard.press('Escape');await expect(menu).toBeFocused();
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

test('primary account action stays readable on hover', async ({ page }) => {
  await page.goto('/sign-in');
  const button=page.getByRole('button',{name:'Log in',exact:true});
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

test('email fields have distinguishable boundaries and keyboard focus',async({page})=>{
  await page.goto('/sign-in');
  const field=page.getByLabel('Email address');
  const ratio=await field.evaluate(el=>{
    const luminance=(color:string)=>{const values=(color.match(/[\d.]+/g)||[]).slice(0,3).map(Number).map(n=>{const c=n/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return values[0]*.2126+values[1]*.7152+values[2]*.0722;};
    const s=getComputedStyle(el),a=luminance(s.borderTopColor),b=luminance(s.backgroundColor);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(3);
  await field.focus();await expect(field).toBeFocused();
  await expect(field).toHaveCSS('border-top-color','rgb(37, 209, 98)');
});
