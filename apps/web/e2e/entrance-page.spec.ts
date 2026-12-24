import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
test.beforeEach(async ({ page }) => { await page.route("**/tiles.openfreemap.org/**", (r) => r.abort()); });
test("the entrance page opens from the venue sheet and keeps unknowns unknown", async ({ page }) => {
  await page.goto("/explore?venue=amnh");
  await page.getByRole("button", { name: /81st Street \/ Rose Center/ }).click();
  await page.getByRole("link", { name: "Open the full page for this entrance" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("81st Street / Rose Center entrance");
  await expect(page.getByText("No source documents the path to this entrance.")).toBeVisible();
  await expect(page.getByText("Door type and width are not documented.")).toBeVisible();
  await expect(page.getByText(/does not mean none exists/)).toBeVisible();
  await expect(page.getByText(/The map does not describe this entrance itself/).first()).toBeVisible();
  await expect(page.locator(".ep-assess")).not.toContainText(/fully accessible|guaranteed|confirmed accessible/i);
  await expect(page.locator(".ep-assess .status")).toHaveText("Unverified");
});
test("a statement about the whole building is labeled as such and not counted", async ({ page }) => {
  await page.goto("/entrances/queens-museum/unspecified");
  await expect(page.getByText("About the whole venue, so it does not count for this entrance").first()).toBeVisible();
  await expect(page.locator(".ep-assess .status")).toHaveText("Unverified");
});
test("a documented barrier is shown as a barrier, with sources in a collapsed section", async ({ page }) => {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Inwood to American Museum of Natural History" }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await page.locator("#last-100").getByRole("button", { name: /Central Park West/ }).click();
  await page.locator("#last-100").getByRole("link", { name: "Open the entrance page" }).click();
  await expect(page.locator(".ep-assess .status")).toContainText("Known barrier");
  const details = page.locator(".src-details");
  await expect(details).not.toHaveAttribute("open", "");
  await details.getByText(/Sources and last verification/).click();
  await expect(details.getByRole("link", { name: /Open source/ }).first()).toHaveAttribute("href", /amnh\.org/);
  await expect(page.getByRole("heading", { name: "Other entrances to this venue" })).toBeVisible();
});
test("an unknown entrance gives a clear not-found page", async ({ page }) => {
  await page.goto("/entrances/amnh/nope");
  await expect(page.getByRole("heading", { name: "Entrance not found" })).toBeVisible();
});
for (const scheme of ["light", "dark"] as const) {
  test(`axe: entrance page in ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/entrances/amnh/rose");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
test("the entrance page does not scroll sideways at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/entrances/amnh/cpw");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
