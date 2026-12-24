import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://127.0.0.1:5173";
const out = new URL("../../../docs/screenshots/", import.meta.url).pathname;
const browser = await chromium.launch();
for (const [name, viewport] of [["results-desktop", { width: 1440, height: 1000 }], ["results-mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  await page.goto(base + "/plan", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Jackson Heights to Queens Museum" }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await page.waitForSelector("h1:has-text('Jackson Heights')");
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}${name}.png`, fullPage: false });
  await ctx.close();
}
await browser.close();
