import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.route("**/tiles.openfreemap.org/**", (r) => r.abort());
  await page.goto("/plan");
  await page.getByRole("button", { name: "Inwood to American Museum of Natural History" }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await expect(page.getByRole("heading", { name: "Can you actually get in?" })).toBeVisible();
}

test("the main entrance fails, a documented alternative is found, and it is not called accessible", async ({ page }) => {
  await open(page);
  const section = page.locator("#last-100");
  await expect(section.locator(".l100-summary")).toContainText("Alternative entrance to check");
  await expect(section.locator(".l100-summary")).toContainText("Why the main entrance does not work for you");
  await expect(section.locator(".l100-summary")).toContainText("Central Park West");
  const list = section.getByRole("list", { name: "Documented entrances" });
  await expect(list.getByRole("button", { name: /Central Park West/ })).toContainText("Known barrier");
  await expect(list.getByRole("button", { name: /81st Street \/ Rose Center/ })).toContainText("best documented option");
  await expect(list.getByRole("button", { name: /81st Street \/ Rose Center/ }).locator(".stop-head .status")).toHaveText("Unverified");
  await expect(section).not.toContainText(/fully accessible|guaranteed/i);
});

test("selecting an entrance shows its evidence, sources, hours and what is missing", async ({ page }) => {
  await open(page);
  const section = page.locator("#last-100");
  await section.locator(".entrance-btn", { hasText: "81st Street / Rose Center" }).click();
  const detail = section.locator("#entrance-detail");
  await detail.getByText(/Source details/).click();
  await expect(detail).toContainText("AMNH museum map (PDF)");
  await expect(detail).toContainText("Still to confirm");
  await expect(detail).toContainText("path to this entrance is not documented");
  await expect(detail.getByRole("link", { name: /Open source/ }).first()).toHaveAttribute("href", /amnh\.org/);
  await section.getByRole("button", { name: /Central Park West/ }).click();
  await expect(detail).toContainText("exception to its wheelchair-accessible entrances");
});

test("opening hours follow the arrival time", async ({ page }) => {
  await open(page);
  const section = page.locator("#last-100");
  await section.getByLabel("Planned arrival at the entrance").fill("18:00");
  await section.locator(".entrance-btn", { hasText: "81st Street / Rose Center" }).click();
  await expect(section.locator("#entrance-detail")).toContainText("A documented window covers 18:00");
  await section.getByLabel("Planned arrival at the entrance").fill("11:00");
  await expect(section.locator("#entrance-detail")).toContainText("not documented");
});

test("an illustrative closure is labeled synthetic and removes the alternative", async ({ page }) => {
  await open(page);
  const section = page.locator("#last-100");
  await section.getByRole("button", { name: /Try an illustrative closure/ }).click();
  await expect(section.getByText(/Illustrative scenario: the closure notice is invented/)).toBeVisible();
  await expect(section.locator(".l100-summary")).toContainText("Every documented entrance has a barrier");
  // The whole journey follows the entrance result.
  await expect(page.locator(".summary")).toContainText(/barrier/i);
  await section.getByRole("button", { name: /Remove the illustrative closure/ }).click();
  await expect(section.locator(".l100-summary")).toContainText("Alternative entrance to check");
});

test("a venue statement about the whole building is not accepted for an entrance", async ({ page }) => {
  await page.route("**/tiles.openfreemap.org/**", (r) => r.abort());
  await page.goto("/plan");
  await page.getByRole("button", { name: "Jackson Heights to Queens Museum" }).click();
  await page.getByRole("button", { name: "Assess this journey" }).click();
  const section = page.locator("#last-100");
  await expect(section.locator(".entrance-btn").first()).toContainText("Unverified");
  await expect(section.locator("#entrance-detail")).toContainText("describes the venue as a whole");
});

test("the entrance explorer works on a phone, by keyboard, without the map", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const section = page.locator("#last-100");
  await expect(section.getByRole("button", { name: "Show entrance map" })).toBeVisible();
  const first = section.locator(".entrance-btn", { hasText: "81st Street / Rose Center" });
  await first.focus();
  await page.keyboard.press("Enter");
  await expect(first).toHaveAttribute("aria-pressed", "true");
  const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(over).toBeLessThanOrEqual(0);
});

for (const scheme of ["light", "dark"] as const) {
  test(`axe: entrance explorer in ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await open(page);
    await page.locator("#last-100").getByRole("button", { name: /Central Park West/ }).click();
    const results = await new AxeBuilder({ page }).include("#last-100").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}

test("Ari answers entrance questions by running the Entrance Agent on the real assessment", async ({ page }) => {
  await open(page);
  await page.locator("#last-100").getByRole("button", { name: "Ask Ari about this entrance" }).click();
  await page.getByRole("button", { name: "Which entrance can I use at this venue?" }).click();
  const log = page.getByRole("log", { name: "Conversation with Ari" });
  await expect(log).toContainText("81st Street / Rose Center", { timeout: 20_000 });
  await expect(log).toContainText("Central Park West");
  await expect(log).toContainText("Not a guarantee".length ? "not a guarantee" : "", { ignoreCase: true });
  await log.getByText(/Behind this answer/).click();
  await expect(log).toContainText("Delegated to entrance_agent");
  await expect(log).toContainText("Site action website_assess_venue_entrances");
  await expect(log).not.toContainText(/fully accessible/i);
});
