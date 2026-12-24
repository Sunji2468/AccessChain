// Checks a deployed AccessChain site the way a visitor and another agent site meet it: public files and their headers,
// every important route loaded directly and refreshed, links followed inside the app, the agent runtime starting from the
// site's own path, and no request failing. It uses no keys.
// Usage: node scripts/verify-deployment.mjs <site url, ending in /> [--json <output file>]
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
const site = (process.argv[2] ?? "").replace(/\/?$/, "/");
if (!/^https?:\/\//.test(site)) { console.error("Usage: node scripts/verify-deployment.mjs <site url> [--json file]"); process.exit(2); }
const jsonOut = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;
const results = [];
const record = (area, name, ok, detail = "") => { results.push({ area, name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  [${area}] ${name}${detail ? `: ${detail}` : ""}`); };

// 1. Public files and headers.
const FILES = [
  ["agent-manifest.json", "json", true], ["links.json", "json", true], ["accesschain_journey.network.json", "json", true], ["accesschain_journey.hocon", null, false],
  ["agent-mcp.json", "json", true], [".well-known/nsdeploy.json", "json", true], [".well-known/nsdeploy-agent.json", "json", true],
  ["bridge/action-bridge.html", "html", false], ["bridge/agent-manifest.json", "json", false], ["runtime/index.js", "javascript", false], ["runtime/engine.js", "javascript", false],
  ["site-actions.js", "javascript", false], ["data/coverage.json", "json", false], ["data/fixtures/latest.json", "json", false], ["accessbench.json", "json", false], ["photos/hero.jpg", "image", false],
];
for (const [file, type, needsCors] of FILES) {
  try {
    const r = await fetch(new URL(file, site), { headers: { Origin: "https://another-agent-site.example" } });
    const ct = r.headers.get("content-type") ?? "";
    const cors = r.headers.get("access-control-allow-origin");
    const okType = !type || ct.includes(type);
    record("files", file, r.status === 200 && okType && (!needsCors || cors === "*" || cors === "https://another-agent-site.example"), `${r.status} ${ct.split(";")[0]}${needsCors ? ` ACAO=${cors}` : ""}`);
  } catch (e) { record("files", file, false, String(e.message ?? e)); }
}
record("files", "site is served over https", site.startsWith("https://") || /^http:\/\/(127\.0\.0\.1|localhost)/.test(site), site.startsWith("https://") ? "https" : "http on this computer");
try {
  const m = await (await fetch(new URL("agent-manifest.json", site))).json();
  const net = m.networks?.[0];
  const n = await fetch(new URL(net.hocon, new URL("agent-manifest.json", site)));
  record("files", "manifest points at a network file that loads", n.status === 200, `${net.name} -> ${net.hocon}`);
} catch (e) { record("files", "manifest points at a network file that loads", false, String(e.message ?? e)); }

// 2. Routes, directly and after a refresh.
const ROUTES = ["", "explore", "explore?venue=amnh", "plan", "preferences", "journeys", "saved", "settings", "developers", "home", "entrances/amnh/rose", "entrances/brooklyn-botanic-garden/unspecified", "journey/current", "journey/current/evidence", "this-page-does-not-exist"];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.addInitScript(() => localStorage.setItem("accesschain.settings.v1", JSON.stringify({ theme: "light", contrast: "system", text: "normal", motion: "system", ari: "on", map: "on" })));
const sitePath = new URL(site).pathname;
async function loadRoute(route, how) {
  const page = await ctx.newPage();
  const bad = [];
  page.on("response", (r) => { const u = r.url(); if (r.status() >= 400 && u.startsWith(new URL(site).origin) && !u.endsWith(`/${route.split("?")[0]}`) && !u.endsWith(`${sitePath}${route}`)) bad.push(`${r.status()} ${u}`); });
  page.on("pageerror", (e) => bad.push(`page error: ${e.message}`));
  page.on("requestfailed", (r) => { if (r.url().startsWith(new URL(site).origin)) bad.push(`request failed: ${r.url()}`); });
  const resp = await page.goto(new URL(route, site).href, { waitUntil: "networkidle" });
  if (how === "refresh") await page.reload({ waitUntil: "networkidle" });
  const h1 = (await page.locator("h1").first().textContent({ timeout: 8000 }).catch(() => null))?.trim() ?? null;
  const assets = await page.evaluate(() => [...document.querySelectorAll("script[src],link[rel=stylesheet]")].map((e) => e.src || e.href));
  const underBase = assets.every((a) => a.startsWith(site));
  await page.close();
  return { status: resp?.status(), h1, bad, assets, underBase };
}
for (const route of ROUTES) {
  for (const how of ["direct", "refresh"]) {
    try {
      const r = await loadRoute(route, how);
      const expected404 = route === "this-page-does-not-exist";
      const ok = Boolean(r.h1) && r.bad.length === 0 && r.underBase && (expected404 ? r.h1 === "Page not found" : r.h1 !== "Page not found");
      record("routes", `${how} /${route}`, ok, `HTTP ${r.status}, h1 "${r.h1 ?? "none"}"${r.underBase ? "" : ", an asset is not under the site path"}${r.bad.length ? `, problems: ${r.bad.slice(0, 3).join("; ")}` : ""}`);
    } catch (e) { record("routes", `${how} /${route}`, false, String(e.message ?? e).slice(0, 160)); }
  }
}

// 3. Navigation inside the app, and the agent runtime starting from this site's own path.
{
  const page = await ctx.newPage();
  const bad = [];
  page.on("pageerror", (e) => bad.push(e.message));
  await page.goto(site, { waitUntil: "networkidle" });
  for (const [link, heading] of [["Explore", /Explore places/], ["My journeys", /My journeys/], ["Saved", /Saved/]]) {
    await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: link, exact: true }).click();
    const ok = await page.getByRole("heading", { level: 1 }).first().textContent().then((t) => heading.test(t ?? "")).catch(() => false);
    record("navigation", `header link ${link}`, ok, page.url().replace(new URL(site).origin, ""));
  }
  await page.goBack();
  record("navigation", "browser Back returns to the previous page", /journeys/.test(page.url()), page.url().replace(new URL(site).origin, ""));
  await page.goto(site, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Ask Ari" }).first().click();
  await page.getByLabel("Describe your trip").fill("Which sample journeys can you assess?");
  await page.getByRole("button", { name: "Send" }).click();
  const answered = await page.getByRole("log", { name: "Conversation with Ari" }).getByText(/Demonstration mode/).waitFor({ timeout: 40000 }).then(() => true).catch(() => false);
  record("runtime", "the official runtime loads from the site's path and the agent network answers (demonstration mode, no key)", answered && bad.length === 0, bad.join("; "));
  await page.close();
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} of ${results.length} checks passed for ${site}`);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ site, checkedAt: new Date().toISOString(), total: results.length, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
process.exit(failed.length ? 1 : 0);
