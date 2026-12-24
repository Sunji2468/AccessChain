// Usage: node scripts/shots.mjs <outdir> <name=path>... [--mobile] [--dark]
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const args = process.argv.slice(2);
const out = args[0];
const mobile = args.includes("--mobile");
const dark = args.includes("--dark");
mkdirSync(out, { recursive: true });
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 }, colorScheme: dark ? "dark" : "light" });
const p = await ctx.newPage();
const theme = dark ? "dark" : "light";
await p.addInitScript((t) => { if (!localStorage.getItem("accesschain.settings.v1")) localStorage.setItem("accesschain.settings.v1", JSON.stringify({ theme: t, contrast: "system", text: "normal", motion: "system", ari: "on", map: "on" })); }, theme);
await p.goto("http://127.0.0.1:5173/", { waitUntil: "networkidle" });
const inApp = (path) => p.evaluate((x) => { history.pushState({}, "", x); dispatchEvent(new PopStateEvent("popstate")); }, path);
for (const spec of args.slice(1).filter((a) => a.includes("="))) {
  const [name, rawPath] = spec.split("="); const path = rawPath.replace("@fold", "");
  if (path.startsWith("sample:")) { await inApp("/plan"); await p.waitForTimeout(500); await p.getByRole("button", { name: new RegExp(path.slice(7), "i") }).first().click(); await p.waitForTimeout(300); await inApp("/journey/current"); }
  else await inApp(path);
  await p.waitForTimeout(3000);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.screenshot({ path: `${out}/${name}${mobile ? "-m" : ""}${dark ? "-dark" : ""}.png`, fullPage: !spec.includes("@fold") });
}
await b.close();
