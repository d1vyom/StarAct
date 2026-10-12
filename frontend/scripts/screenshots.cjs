const { chromium, devices } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const { tmpdir } = require('node:os');

const BASE = process.env.SCREENSHOT_BASE_URL || 'http://localhost:3000';
if (!['localhost','127.0.0.1','[::1]'].includes(new URL(BASE).hostname)) throw new Error('Capture requires an explicitly selected localhost preview');
const OUT = path.resolve(process.argv[2] || fs.mkdtempSync(path.join(tmpdir(),'staract-ui-')));

const PAGES = [
  ["landing", "/"],
  ["register", "/register"],
  ["directory", "/directory"],
  ["marketplace", "/marketplace"],
  ["logistics", "/logistics"],
  ["workspace", "/workspace"],
  ["sign-in", "/sign-in"],
];

async function settlePage(page) {
  await page.locator('main').waitFor();
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(document.getAnimations()
      .filter(animation => Number.isFinite(animation.effect.getComputedTiming().endTime))
      .map(animation => animation.finished.catch(() => {})));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  for (const [mode, theme] of [["light", "light"], ["dark", "dark"]]) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      colorScheme: mode,
      reducedMotion: 'reduce',
    });
    await ctx.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
    const page = await ctx.newPage();

    for (const [name, route] of PAGES) {
      await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      await settlePage(page);
      await page.screenshot({ path: path.join(OUT, `${name}-${mode}.png`), fullPage: true, animations: 'disabled' });
      console.log(`  ${name}-${mode}.png`);
    }
    await ctx.close();
  }

  // Mobile width, both themes
  for (const [mode, theme] of [["light", "light"], ["dark", "dark"]]) {
    const ctx = await browser.newContext({ ...devices["Pixel 7"], colorScheme: mode, reducedMotion: 'reduce' });
    await ctx.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
    const page = await ctx.newPage();
    for (const [name, route] of PAGES) {
      await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      await settlePage(page);
      await page.screenshot({ path: path.join(OUT, `${name}-mobile-${mode}.png`), fullPage: true, animations: 'disabled' });
      console.log(`  ${name}-mobile-${mode}.png`);
    }
    await ctx.close();
  }

  await browser.close();
  console.log(`\nSaved to ${OUT}`);
})();
