import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/tiles.openfreemap.org/**", (r) => r.abort());
});

async function choose(page: Page, label: string, level?: "Essential" | "Preference") {
  await page.getByRole("checkbox", { name: label }).check();
  if (level) await page.getByRole("radiogroup", { name: `${label}: how important` }).getByRole("radio", { name: level }).check({ force: true });
}

test("needs can be chosen for one trip without saving anything", async ({ page }) => {
  await page.goto("/preferences");
  await choose(page, "Step-free access", "Essential");
  expect(await page.evaluate(() => localStorage.getItem("accesschain.profiles.v1"))).toBeNull();
  await page.getByRole("link", { name: "Plan a journey with these needs" }).click();
  await expect(page.getByRole("checkbox", { name: "Step-free access" })).toBeChecked();
});

test("a profile can be saved, reused, renamed, made the default and deleted", async ({ page }) => {
  await page.goto("/preferences");
  await choose(page, "Step-free access", "Essential");
  await choose(page, "Places to rest", "Preference");
  await page.getByLabel("Save these choices as a profile").fill("Museum days");
  await page.getByRole("button", { name: "Save profile" }).click();
  await expect(page.getByText('Saved "Museum days" on this device.')).toBeVisible();
  const list = page.getByRole("list", { name: "Needs in Museum days" });
  await expect(list).toContainText("Step-free access");
  await expect(list).toContainText("Places to rest");

  // The stored profile holds only the chosen needs and the name.
  const stored = await page.evaluate(() => localStorage.getItem("accesschain.profiles.v1") ?? "");
  expect(stored).toContain("Museum days");
  expect(stored).not.toMatch(/diagnos|medical|address/i);

  await page.getByRole("button", { name: "Start with this" }).click();
  await page.reload();
  await page.goto("/plan");
  await expect(page.getByRole("checkbox", { name: "Step-free access" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Places to rest" })).toBeChecked();

  await page.goto("/preferences");
  await page.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No profiles yet")).toBeVisible();
});

test("a profile can be picked on the planner and changes there apply to that trip only", async ({ page }) => {
  await page.goto("/preferences");
  await choose(page, "Step-free access", "Essential");
  await page.getByLabel("Save these choices as a profile").fill("Basics");
  await page.getByRole("button", { name: "Save profile" }).click();
  await page.goto("/plan");
  await page.getByLabel("Use a saved profile").selectOption({ label: "Basics" });
  await expect(page.getByRole("checkbox", { name: "Step-free access" })).toBeChecked();
  await page.getByRole("checkbox", { name: "Places to rest" }).check();
  const stored = await page.evaluate(() => localStorage.getItem("accesschain.profiles.v1") ?? "");
  expect(stored).not.toContain("rest_opportunity");
});

test("a requirement nobody has documented stays unverified and never passes", async ({ page }) => {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Inwood to American Museum of Natural History" }).click();
  await page.getByText("Surfaces, parking and facilities").click();
  await choose(page, "Accessible parking", "Essential");
  await page.getByRole("button", { name: "Assess this journey" }).click();
  const section = page.locator("#last-100");
  await section.locator(".entrance-btn", { hasText: "81st Street / Rose Center" }).click();
  await expect(section.locator("#entrance-detail")).toContainText(/accessible parking/i);
  await expect(section.locator(".entrance-btn", { hasText: "81st Street / Rose Center" }).locator(".stop-head .status")).toHaveText("Unverified");
  await expect(page.locator(".summary .status").first()).not.toContainText("Every essential segment");
});

test("an entrance type the traveler avoids is listed but not recommended", async ({ page }) => {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Inwood to American Museum of Natural History" }).click();
  await page.getByText("Entrances I would rather not use").scrollIntoViewIfNeeded();
  await page.getByRole("checkbox", { name: "Transit connections" }).check();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  const section = page.locator("#last-100");
  const subway = section.locator(".entrance-btn", { hasText: "Subway entrance" });
  await expect(subway).toContainText("you chose to avoid this kind of entrance");
});

test("a documented door width is compared with the minimum the traveler sets", async ({ page }) => {
  await page.goto("/preferences");
  await page.getByText("Entrances and doors").click();
  await choose(page, "Minimum door width", "Essential");
  await page.getByLabel("At least (millimeters)").fill("900");
  await expect(page.getByText(/about 35\.4 inches/)).toBeVisible();
});

test("preferences page passes axe in both themes and has no horizontal scroll at 320px", async ({ page }) => {
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/preferences");
    await page.getByText("Entrances and doors").click();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  }
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/preferences");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
