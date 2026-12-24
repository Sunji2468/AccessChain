import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const FEED = "**/nyct%2Fnyct_ene.json";
const OUTAGE = [{ equipment: "EL382", outagedate: "12/24/2026 06:00:00 PM", estimatedreturntoservice: "12/25/2026 06:00:00 AM", reason: "Repair", isupcomingoutage: "N" }];
const json = (body: unknown) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });

test.beforeEach(async ({ page }) => {
  await page.route("**/tiles.openfreemap.org/**", (r) => r.abort());
});

async function saveBrooklyn(page: Page, name = "Garden day") {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Prospect Park area to Brooklyn Botanic Garden" }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Prospect Park");
  await page.getByRole("button", { name: "Save this journey" }).click();
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText(`Saved "${name}" on this device`)).toBeVisible();
}
async function inApp(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

test("saving keeps the request and the evidence snapshot, and nothing personal", async ({ page }) => {
  await saveBrooklyn(page);
  const stored = await page.evaluate(() => localStorage.getItem("accesschain.journeys.v1") ?? "");
  const data = JSON.parse(stored);
  expect(data.journeys).toHaveLength(1);
  const j = data.journeys[0];
  expect(j.request.originId).toBe("prospect-park-brooklyn");
  expect(j.snapshots[0].evidence.length).toBeGreaterThan(3);
  expect(j.snapshots[0].evidence[0]).toHaveProperty("sourceName");
  expect(Object.keys(j.request).sort()).toEqual(["arrivalTime", "avoidEntranceKinds", "departAt", "destinationId", "originId", "requirements", "returnAt"]);
  expect(stored).not.toMatch(/originText|destinationText|address|diagnos/i);
});

test("My journeys says plainly that nothing is monitored in the background", async ({ page }) => {
  await page.goto("/journeys");
  await expect(page.getByText("does not watch journeys in the background")).toBeVisible();
  await expect(page.getByText("cannot notify you")).toBeVisible();
  await expect(page.getByText("No saved journeys yet.")).toBeVisible();
});

test("a saved journey survives a reload and shows its snapshot time and provenance", async ({ page }) => {
  await saveBrooklyn(page);
  await page.reload();
  await page.goto("/journeys");
  const card = page.getByRole("listitem").filter({ hasText: "Garden day" });
  await expect(card).toContainText("Saved snapshot");
  await expect(card).toContainText("Evidence as of");
  await expect(card).toContainText("That is not live data.");
});

test("a recheck that finds an outage names the part, the old and new condition, and the new evidence", async ({ page }) => {
  await saveBrooklyn(page);
  await page.route(FEED, (route) => route.fulfill(json(OUTAGE)));
  await inApp(page, "/journeys");
  await page.getByRole("button", { name: "Recheck now" }).click();
  const card = page.getByRole("listitem").filter({ hasText: "Garden day" });
  await expect(card).toContainText("Rechecked live", { timeout: 15000 });
  await expect(card.locator(".diff")).toContainText("went from");
  await expect(card.locator(".diff")).toContainText("Known barrier");
  await expect(card.locator(".diff")).toContainText("Enter Prospect Park");
  await expect(card.locator(".diff")).toContainText("MTA elevator and escalator outage feed");
  await expect(card.locator(".diff")).toContainText("live");
  await expect(card).toContainText("Last checked");
});

test("a recheck that changes only the wording of the evidence says the condition is the same", async ({ page }) => {
  await saveBrooklyn(page);
  await page.route(FEED, (route) => route.fulfill(json([])));
  await inApp(page, "/journeys");
  await page.getByRole("button", { name: "Recheck now" }).click();
  const card = page.getByRole("listitem").filter({ hasText: "Garden day" });
  await expect(card.locator(".diff")).toContainText("The overall result did not change", { timeout: 15000 });
  await expect(card.locator(".diff")).toContainText("evidence changed");
});

test("a failed recheck is recorded as a failed read and never as a pass", async ({ page }) => {
  await saveBrooklyn(page);
  await page.route(FEED, (route) => route.abort());
  await inApp(page, "/journeys");
  await page.getByRole("button", { name: "Recheck now" }).click();
  const card = page.getByRole("listitem").filter({ hasText: "Garden day" });
  await expect(card).toContainText("The last live read failed", { timeout: 15000 });
  await expect(card).not.toContainText("Every essential segment is supported");
});

test("opening a saved journey loads its request into the results page", async ({ page }) => {
  await saveBrooklyn(page);
  await inApp(page, "/journeys");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Prospect Park");
});

test("a journey can be renamed, grouped, pinned and deleted with a confirmation", async ({ page }) => {
  await saveBrooklyn(page);
  await inApp(page, "/journeys");
  const card = page.getByRole("listitem").filter({ hasText: "Garden day" });
  await card.getByText("History and settings").click();
  await card.getByRole("button", { name: "Rename or group" }).click();
  await card.getByLabel("Name", { exact: true }).fill("Brooklyn garden");
  await card.getByLabel("Trip or group").fill("Spring trips");
  await card.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("heading", { name: "Spring trips" })).toBeVisible();
  const renamed = page.getByRole("listitem").filter({ hasText: "Brooklyn garden" });
  await renamed.getByRole("button", { name: "Pin" }).click();
  await expect(renamed).toContainText("Pinned: Brooklyn garden");
  await renamed.getByRole("button", { name: "Delete" }).click();
  await expect(renamed.getByText('Delete "Brooklyn garden" and its history?')).toBeVisible();
  await renamed.getByRole("button", { name: "Keep it" }).click();
  await expect(renamed).toBeVisible();
  await renamed.getByRole("button", { name: "Delete" }).click();
  await renamed.getByRole("button", { name: "Yes, delete it" }).click();
  await expect(page.getByText("No saved journeys yet.")).toBeVisible();
});

test("a place can be saved from Explore, listed on Saved, and removed", async ({ page }) => {
  await page.goto("/explore?venue=amnh");
  await page.getByRole("button", { name: "Save this place" }).click();
  await inApp(page, "/saved");
  await expect(page.getByRole("heading", { name: "Saved destinations" })).toBeVisible();
  await expect(page.getByText("American Museum of Natural History").first()).toBeVisible();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByText("No saved destinations yet.")).toBeVisible();
});

test("Settings can download everything stored and clear it", async ({ page }) => {
  await saveBrooklyn(page);
  await inApp(page, "/settings");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download my data" }).click()]);
  expect(download.suggestedFilename()).toBe("accesschain-my-data.json");
  await page.getByRole("button", { name: "Clear saved data" }).click();
  await expect(page.getByText(/Cleared \d+ saved item/)).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("accesschain.journeys.v1"))).toBeNull();
  await inApp(page, "/journeys");
  await expect(page.getByText("No saved journeys yet.")).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe: saved journeys with a change history in ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await saveBrooklyn(page);
    await page.route(FEED, (route) => route.fulfill(json(OUTAGE)));
    await inApp(page, "/journeys");
    await page.getByRole("button", { name: "Recheck now" }).click();
    await expect(page.locator(".diff")).toBeVisible({ timeout: 15000 });
    await page.getByText("History and settings").click();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

test("saved pages do not scroll sideways at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await saveBrooklyn(page);
  await inApp(page, "/journeys");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  await inApp(page, "/saved");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
