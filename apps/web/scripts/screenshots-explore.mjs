import { chromium } from "@playwright/test";
const base = process.argv[2] ?? "http://127.0.0.1:5173";
const out = new URL("../../../docs/screenshots/", import.meta.url).pathname;
const browser = await chromium.launch();
for (const [name, viewport] of [["explore-desktop", { width: 1440, height: 900 }], ["explore-mobile", { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  await page.goto(base + "/preferences", { waitUntil: "networkidle" });
  await page.getByRole("checkbox", { name: "Step-free access" }).check();
  await page.evaluate(() => { history.pushState({}, "", "/explore?venue=amnh"); dispatchEvent(new PopStateEvent("popstate")); });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}${name}.png` });
  await ctx.close();
}
await browser.close();
