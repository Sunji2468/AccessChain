import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const OUTAGE_FEED = "**/nyct%2Fnyct_ene.json";

// Map tiles come from a third-party server. Tests do not depend on it.
async function blockTiles(page: Page) {
  await page.route("**/tiles.openfreemap.org/**", (route) => route.abort());
}

async function assess(page: Page, sample: string) {
  await page.goto("/plan");
  await page.getByRole("button", { name: sample }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(" to ");
}

test.beforeEach(async ({ page }) => {
  await blockTiles(page);
});

test("a real barrier is found, named and sourced, and the journey is never called supported", async ({ page }) => {
  await assess(page, "Jackson Heights to Queens Museum");
  const summary = page.locator(".summary");
  await expect(summary).toContainText("Blocked by a known barrier");
  await expect(summary).toContainText("Mets-Willets Point");
  await expect(page.getByText("Saved snapshot").first()).toBeVisible();
  await expect(page.getByText("This is not live data.")).toBeVisible();

  // The affected segment is selectable from the list, and its evidence names the source and the time.
  await page.locator(".stop-btn", { hasText: "Exit at Mets-Willets Point" }).click();
  const detail = page.locator("#detail-exit");
  await expect(detail).toContainText("MTA Subway Stations (data.ny.gov)");
  await expect(detail).toContainText("Official source");
  await expect(detail).toContainText("Retrieved");
  await expect(detail.getByRole("link", { name: /Open source/ })).toHaveAttribute("href", /data\.ny\.gov/);
  await expect(page.locator("main")).not.toContainText(/is guaranteed|guaranteed safe|fully accessible/i);
});

test("every status is shown with an icon and words, not color alone", async ({ page }) => {
  await assess(page, "Jackson Heights to Queens Museum");
  const badges = page.locator(".route-list .status");
  const n = await badges.count();
  expect(n).toBeGreaterThan(4);
  for (let i = 0; i < n; i++) {
    const badge = badges.nth(i);
    await expect(badge.locator("svg")).toHaveCount(1);
    expect((await badge.innerText()).trim().length).toBeGreaterThan(3);
  }
});

test("the alternative is assessed on its own evidence and is not declared accessible", async ({ page }) => {
  await assess(page, "Jackson Heights to Queens Museum");
  const table = page.getByRole("table");
  await expect(table).toContainText("Via Flushing-Main St");
  const row = table.getByRole("row", { name: /Via Flushing-Main St/ });
  await expect(row).not.toContainText("Supported by available evidence");
  await page.getByText(/Via Flushing-Main St: every part, assessed separately/).click();
  await expect(page.getByText(/No route from Flushing-Main St to the Queens Museum is recorded/)).toBeVisible();
});

test("a failed live recheck is reported as unavailable and invents nothing", async ({ page }) => {
  await page.route(OUTAGE_FEED, (route) => route.abort());
  await assess(page, "Inwood to American Museum of Natural History");
  await page.getByRole("button", { name: "Recheck equipment status now" }).click();
  await expect(page.getByText("Rechecked live")).toBeVisible();
  await page.getByText("Behind your journey").click();
  await expect(page.getByText(/Could not retrieve it/)).toBeVisible();
  // The saved outage is still inside its freshness window, so it still counts.
  await expect(page.locator(".summary")).toContainText("barrier");
});

test("a live recheck that finds no listing still does not claim the elevator works", async ({ page }) => {
  await page.route(OUTAGE_FEED, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "[]" }));
  await assess(page, "Prospect Park area to Brooklyn Botanic Garden");
  await page.getByRole("button", { name: "Recheck equipment status now" }).click();
  await expect(page.getByText("Rechecked live")).toBeVisible();
  await page.getByRole("button", { name: /Enter Prospect Park/ }).click();
  await expect(page.locator("#detail-entry")).toContainText("not confirmation that the equipment works");
  await expect(page.locator("#detail-entry")).toContainText("Live");
});

test("a live recheck that lists an outage turns the segment into a known barrier and names the change", async ({ page }) => {
  const feed = [{ equipment: "EL382", outagedate: "12/24/2026 06:00:00 PM", estimatedreturntoservice: "12/25/2026 06:00:00 AM", reason: "Repair", isupcomingoutage: "N" }];
  await page.route(OUTAGE_FEED, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(feed) }));
  await assess(page, "Prospect Park area to Brooklyn Botanic Garden");
  await expect(page.locator(".summary")).not.toContainText("Blocked by a known barrier");
  await page.getByRole("button", { name: "Recheck equipment status now" }).click();
  await expect(page.locator(".summary")).toContainText("Blocked by a known barrier");
  await expect(page.getByText("Changed since the last assessment")).toBeVisible();
  await expect(page.getByText("Changed since the last assessment").locator("..")).toContainText("Enter Prospect Park");
});

test("the way back is assessed only when a return time is set", async ({ page }) => {
  await assess(page, "Prospect Park area to Brooklyn Botanic Garden");
  await expect(page.getByRole("heading", { name: "Return trip" })).toBeVisible();
  await page.goto("/plan");
  await page.getByRole("button", { name: "Clear the form" }).click();
  await page.getByRole("button", { name: "Inwood to American Museum of Natural History" }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await expect(page.getByRole("heading", { name: "Return trip" })).toHaveCount(0);
  await expect(page.getByText("No return was requested")).toBeVisible();
});

test("the traveler's own confirmation supports only the departure", async ({ page }) => {
  await assess(page, "Prospect Park area to Brooklyn Botanic Garden");
  await page.getByRole("button", { name: /Leave home/ }).click();
  await page.getByRole("checkbox", { name: /no stairs/ }).check();
  await expect(page.locator("#stop-dep")).toContainText("Supported by available evidence");
  await expect(page.locator("#stop-entry")).not.toContainText("Supported by available evidence");
});

test("a source that publishes no wheelchair fields shows as unavailable, with the reason", async ({ page }) => {
  await assess(page, "Inwood to American Museum of Natural History");
  await page.getByRole("button", { name: /Board the A train/ }).click();
  const detail = page.locator("#detail-board0");
  await expect(detail).toContainText("Unavailable source");
  await expect(detail).toContainText("wheelchair_boarding");
});

test("the page stays fully usable when the map cannot load", async ({ page }) => {
  await assess(page, "Jackson Heights to Queens Museum");
  await expect(page.getByText(/The map could not load|could not be drawn/).first()).toBeVisible({ timeout: 15000 });
  await page.locator(".stop-btn", { hasText: "Exit at Mets-Willets Point" }).click();
  await expect(page.locator("#detail-exit")).toBeVisible();
});

test("the map can be turned off in settings and the list is complete", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "List only" }).check({ force: true });
  await assess(page, "Jackson Heights to Queens Museum");
  await expect(page.getByRole("region", { name: /Map of stations/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Exit at Mets-Willets Point/ })).toBeVisible();
});

test("phones get a List and Map switch with the list first", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await assess(page, "Jackson Heights to Queens Museum");
  const list = page.getByRole("button", { name: "List", exact: true });
  const map = page.getByRole("button", { name: "Map", exact: true });
  await expect(list).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Journey, part by part" })).toBeVisible();
  await map.click();
  await expect(map).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { name: "Journey, part by part" })).toBeHidden();
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe: results and evidence pages in ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await assess(page, "Jackson Heights to Queens Museum");
    await page.locator(".stop-btn", { hasText: "Exit at Mets-Willets Point" }).click();
    let results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
    await page.getByRole("link", { name: "Open the Evidence Explorer" }).click();
    await expect(page.getByRole("heading", { name: "Evidence Explorer" })).toBeVisible();
    results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

test("no horizontal scrolling on results and evidence at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await assess(page, "Prospect Park area to Brooklyn Botanic Garden");
  await page.getByRole("button", { name: /Enter Prospect Park/ }).click();
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(await over()).toBeLessThanOrEqual(0);
  await page.getByRole("link", { name: "Open the Evidence Explorer" }).click();
  expect(await over()).toBeLessThanOrEqual(0);
});
