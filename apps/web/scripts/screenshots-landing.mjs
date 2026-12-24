// Captures both landing variations at desktop and mobile widths in light and dark, into docs/screenshots/landing/.
// Start the dev server first: npx vite
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const base = process.env.BASE ?? "http://127.0.0.1:5173";
const out = new URL("../../../docs/screenshots/landing/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const v of ["landing"]) for (const theme of ["light", "dark"]) for (const [name, w, h] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
  const p = await ctx.newPage();
  await p.addInitScript((t) => localStorage.setItem("accesschain.settings.v1", JSON.stringify({ theme: t, contrast: "system", text: "normal", motion: "system", ari: "on", map: "on" })), theme);
  await p.goto(`${base}/`, { waitUntil: "networkidle" });
  await p.waitForTimeout(3000);
  await p.screenshot({ path: `${out}${v}-${name}-${theme}-fold.png` });
  for (let y = 0; y < 9000; y += 600) { await p.evaluate((yy) => window.scrollTo(0, yy), y); await p.waitForTimeout(120); }
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(400);
  await p.addStyleTag({ content: ".bottom-nav{position:absolute !important}" });
  await p.screenshot({ path: `${out}${v}-${name}-${theme}-full.png`, fullPage: true });
  await ctx.close();
}
await b.close();
