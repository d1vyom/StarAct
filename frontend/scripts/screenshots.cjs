const { chromium } = require("@playwright/test");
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

  for (const [name, width, height] of [['desktop',1440,900],['tablet',768,1024],['mobile',390,844]]) {
    const ctx = await browser.newContext({
      viewport: {width,height}, deviceScaleFactor: 1, colorScheme: 'dark', reducedMotion: 'reduce',
    });
    const page = await ctx.newPage();
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
    for (const [screen, route] of PAGES) {
      await page.goto(`${BASE}${route}`, {waitUntil: 'networkidle'});
      await settlePage(page);
      await page.screenshot({path: path.join(OUT, `${screen}-${name}.png`), fullPage: true, animations: 'disabled'});
      console.log(`  ${screen}-${name}.png`);
    }
    if(errors.length)throw new Error(`Preview browser reported ${errors.length} runtime/console errors at ${name}`);
    await ctx.close();
  }

  await browser.close();
  console.log(`\nSaved to ${OUT}`);
})();
