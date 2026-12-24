// Captures reference screenshots with Playwright. Usage: node scripts/screenshots.mjs [baseUrl]
import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://127.0.0.1:5173";
const out = new URL("../../../docs/screenshots/", import.meta.url).pathname;
const shots = [
  ["landing-desktop", "/", { width: 1440, height: 900 }, "light", false],
  ["landing-desktop-full", "/", { width: 1440, height: 900 }, "light", true],
  ["landing-mobile", "/", { width: 390, height: 844 }, "light", false],
  ["landing-mobile-full", "/", { width: 390, height: 844 }, "light", true],
  ["landing-dark", "/", { width: 1440, height: 900 }, "dark", false],
  ["home-mobile", "/home", { width: 390, height: 844 }, "light", false],
  ["home-desktop", "/home", { width: 1440, height: 900 }, "light", false],
  ["home-dark-mobile", "/home", { width: 390, height: 844 }, "dark", false],
  ["plan-desktop", "/plan", { width: 1440, height: 900 }, "light", false],
];
const browser = await chromium.launch();
for (const [name, path, viewport, scheme, full] of shots) {
  const ctx = await browser.newContext({ viewport, colorScheme: scheme, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}${name}.png`, fullPage: full });
  await ctx.close();
}
await browser.close();
console.log("saved to", out);
