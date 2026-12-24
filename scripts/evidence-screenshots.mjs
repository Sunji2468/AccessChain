// Takes real-browser screenshots of a running AccessChain site, for the evidence folder.
// Usage: node scripts/evidence-screenshots.mjs <site url> <output folder>
import { mkdirSync } from "node:fs";
import { chromium } from "playwright";
const site = (process.argv[2] ?? "").replace(/\/?$/, "/");
const out = process.argv[3];
if (!site.startsWith("http") || !out) { console.error("Usage: node scripts/evidence-screenshots.mjs <site url> <output folder>"); process.exit(2); }
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
for (const [name, w, h] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(() => localStorage.setItem("accesschain.settings.v1", JSON.stringify({ theme: "light", contrast: "system", text: "normal", motion: "system", ari: "on", map: "on" })));
  const p = await ctx.newPage();
  const shot = (file, full = false) => p.screenshot({ path: `${out}/${file}-${name}.png`, fullPage: full });
  const go = async (path) => { await p.goto(new URL(path, site).href, { waitUntil: "networkidle" }); await p.waitForTimeout(3500); };
  await go(""); await shot("01-landing");
  await go("explore"); await p.getByRole("button", { name: /American Museum of Natural History/ }).first().click(); await p.waitForTimeout(1200); await shot("02-explore-venue-selected");
  await go("plan"); await shot("03-plan", true);
  await p.getByRole("button", { name: /Inwood to American Museum/ }).click(); await p.getByRole("button", { name: "Assess this journey" }).click(); await p.waitForTimeout(3500); await shot("04-results", true);
  await p.getByRole("button", { name: "Save this journey" }).click().catch(() => {}); await p.getByRole("button", { name: /^Save/ }).last().click().catch(() => {});
  await p.locator("#last-100").scrollIntoViewIfNeeded(); await shot("05-last-100-meters");
  await go("entrances/amnh/rose"); await shot("06-entrance-page", true);
  await p.getByText("Sources and last verification").click(); await shot("07-entrance-sources", true);
  await go("preferences"); await shot("08-preferences", true);
  await go("developers"); await shot("09-developers", true);
  await go(""); await p.getByRole("button", { name: "Ask Ari" }).first().click(); await p.getByText("AI model settings (optional)").click(); await p.waitForTimeout(500); await shot("10-ari-model-settings");
  await ctx.close();
}
await browser.close();
console.log(`Screenshots written to ${out}`);
