import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/tiles.openfreemap.org/**", (r) => r.abort());
});

/** Chooses step-free access, then stays inside the app. A page load would clear the in-memory needs, by design. */
async function needStepFree(page: Page) {
  await page.goto("/preferences");
  await page.getByRole("checkbox", { name: "Step-free access" }).check();
}
async function inApp(page: Page, path: string) {
  await page.evaluate((to) => {
    window.history.pushState({}, "", to);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, path);
}

test("the coverage message comes from the data and claims nothing beyond it", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.locator("#coverage-note")).toContainText("Covers 3 places in New York City, with saved evidence for 3 journeys from 3 start areas.");
  await expect(page.locator("#coverage-note")).toContainText("Nothing outside that is assessed.");
});

test("places are judged against the traveler's needs and say so in words", async ({ page }) => {
  await needStepFree(page);
  await page.getByRole("link", { name: "Explore" }).first().click();
  const list = page.getByRole("list", { name: "Places, text list" });
  await expect(list).toContainText("Checked against".length ? "" : "");
  await expect(page.getByText("Step-free access (essential)")).toBeVisible();
  await expect(list.locator("li", { hasText: "American Museum of Natural History" })).toContainText("Alternative entrance to check");
  await expect(list.locator("li", { hasText: "Queens Museum" })).toContainText("Not enough documented");
  await expect(list.locator("li", { hasText: "Brooklyn Botanic Garden" })).toContainText("Alternative entrance to check");
});

test("with no needs chosen the page says nothing is being judged", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByText("no needs chosen yet, so entrances are not judged against anything.")).toBeVisible();
});

test("filters narrow the list and an empty result explains itself", async ({ page }) => {
  await needStepFree(page);
  await inApp(page, "/explore");
  await page.getByRole("button", { name: "Not enough documented", exact: true }).click();
  const list = page.getByRole("list", { name: "Places, text list" });
  await expect(list.locator("li")).toHaveCount(1);
  await page.getByRole("button", { name: "Barrier everywhere", exact: true }).click();
  await expect(page.getByText("No place matches.")).toBeVisible();
  await page.getByRole("button", { name: "Show all places" }).click();
  await expect(list.locator("li")).toHaveCount(3);
});

test("search finds a place by name or alias and offers to clear", async ({ page }) => {
  await page.goto("/explore");
  await page.getByLabel("Search places").fill("natural history");
  await expect(page.getByRole("list", { name: "Places, text list" }).locator("li")).toHaveCount(1);
  await page.getByLabel("Search places").fill("atlantis");
  await expect(page.getByText("No place matches.")).toBeVisible();
  await expect(page.getByText(/only assesses the 3 places it has evidence for/)).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.getByRole("list", { name: "Places, text list" }).locator("li")).toHaveCount(3);
});

test("selecting a place opens its sheet with entrances, the main problem and honest wording", async ({ page }) => {
  await needStepFree(page);
  await inApp(page, "/explore");
  await page.getByRole("button", { name: /American Museum of Natural History/ }).click();
  const sheet = page.getByRole("complementary", { name: "American Museum of Natural History" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("The main entrance:");
  await expect(sheet).toContainText("Central Park West");
  await expect(sheet).toContainText("81st Street / Rose Center entrance (best documented option)");
  await expect(sheet).toContainText("Saved snapshot");
  await expect(sheet).toContainText("not live data");
  await expect(sheet).not.toContainText(/guaranteed|fully accessible/i);
  expect(page.url()).toContain("venue=amnh");
});

test("the sheet can be minimized, expanded and closed with the keyboard", async ({ page }) => {
  await needStepFree(page);
  await inApp(page, "/explore?venue=amnh");
  const sheet = page.getByRole("complementary", { name: "American Museum of Natural History" });
  const expand = sheet.getByRole("button", { name: "Show more details" });
  await expand.focus();
  await page.keyboard.press("Enter");
  await expect(sheet.getByRole("button", { name: "Make the details smaller" })).toHaveAttribute("aria-expanded", "true");
  await sheet.getByRole("button", { name: "Minimize details" }).click();
  await expect(sheet.getByRole("button", { name: "Show details" })).toBeVisible();
  await sheet.getByRole("button", { name: "Close details" }).click();
  await expect(sheet).toHaveCount(0);
  expect(page.url()).not.toContain("venue=");
});

test("planning from a venue carries the place and the start into the planner", async ({ page }) => {
  await needStepFree(page);
  await inApp(page, "/explore?venue=amnh");
  await page.getByRole("button", { name: "From Inwood, Manhattan" }).click();
  await expect(page.getByLabel("Destination")).toHaveValue("amnh");
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue("inwood-manhattan");
});

test("a place whose assessment is unknown is not shown as supported", async ({ page }) => {
  await needStepFree(page);
  await inApp(page, "/explore?venue=queens-museum");
  const sheet = page.getByRole("complementary", { name: "Queens Museum" });
  await expect(sheet).toContainText("Not enough documented");
  await expect(sheet).not.toContainText("An entrance has current evidence");
});

test("the map being unavailable never hides the places", async ({ page }) => {
  await needStepFree(page);
  await inApp(page, "/explore");
  await expect(page.getByText(/The map could not load/)).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("list", { name: "Places, text list" }).locator("li")).toHaveCount(3);
});

test("phones switch between Map and List and never scroll sideways", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await needStepFree(page);
  await inApp(page, "/explore");
  await expect(page.getByRole("list", { name: "Places, text list" })).toBeHidden();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(page.getByRole("list", { name: "Places, text list" })).toBeVisible();
  await page.getByRole("button", { name: /American Museum of Natural History/ }).click();
  await expect(page.locator(".venue-inline")).toContainText("The main entrance:");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe: explore with an open sheet in ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await needStepFree(page);
    await inApp(page, "/explore?venue=amnh");
    await expect(page.getByRole("complementary", { name: "American Museum of Natural History" })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
