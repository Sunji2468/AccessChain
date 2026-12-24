// Visual review: planner, results and saved journeys at phone, tablet and desktop widths. Output: docs/screenshots/review/
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const out = new URL("../../../docs/screenshots/review/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const [name, w, h] of [["phone", 390, 844], ["tablet", 768, 1024], ["desktop", 1440, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage();
  await p.addInitScript(() => localStorage.setItem("accesschain.settings.v1", JSON.stringify({ theme: "light", contrast: "system", text: "normal", motion: "system", ari: "on", map: "on" })));
  await p.goto("http://127.0.0.1:5173/plan", { waitUntil: "networkidle" });
  await p.screenshot({ path: `${out}plan-${name}.png`, fullPage: true });
  await p.getByRole("button", { name: /Prospect Park area to Brooklyn/ }).click();
  await p.getByRole("button", { name: "Assess this journey" }).click();
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `${out}results-${name}.png`, fullPage: true });
  await p.getByRole("button", { name: "Save this journey" }).click();
  await p.getByRole("button", { name: /^Save/ }).last().click().catch(() => {});
  await p.waitForTimeout(500);
  await p.evaluate(() => { history.pushState({}, "", "/journeys"); dispatchEvent(new PopStateEvent("popstate")); });
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}journeys-${name}.png`, fullPage: true });
  await ctx.close();
}
await b.close();
