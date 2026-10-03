const { chromium, devices } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");

const BASE = "http://localhost:3000";
const OUT = path.resolve(process.argv[2] || "../screenshots");

const PAGES = [
  ["landing", "/"],
  ["register", "/register"],
  ["directory", "/directory"],
  ["rfq", "/rfq"],
  ["supplier", "/supplier"],
  ["transport", "/transport"],
  ["admin", "/admin"],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();

  for (const [mode, theme] of [["light", "light"], ["dark", "dark"]]) {
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 1,
      colorScheme: mode,
    });
    await ctx.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
    const page = await ctx.newPage();

    for (const [name, route] of PAGES) {
      await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(900); // let entrance animations settle
      await page.screenshot({ path: path.join(OUT, `${name}-${mode}.png`), fullPage: true });
      console.log(`  ${name}-${mode}.png`);
    }
    await ctx.close();
  }

  // Mobile width, both themes
  for (const [mode, theme] of [["light", "light"], ["dark", "dark"]]) {
    const ctx = await browser.newContext({ ...devices["Pixel 7"] });
    await ctx.addInitScript((t) => window.localStorage.setItem("theme", t), theme);
    const page = await ctx.newPage();
    for (const [name, route] of [["landing", "/"], ["directory", "/directory"], ["register", "/register"]]) {
      await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(900);
      await page.screenshot({ path: path.join(OUT, `${name}-mobile-${mode}.png`), fullPage: true });
      console.log(`  ${name}-mobile-${mode}.png`);
    }
    await ctx.close();
  }

  await browser.close();
  console.log(`\nSaved to ${OUT}`);
})();
