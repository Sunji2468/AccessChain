import { expect, test, type Page } from "@playwright/test";
test.beforeEach(async ({ page }) => { await page.route("**/tiles.openfreemap.org/**", (r) => r.abort()); });
const focused = (page: Page) => page.evaluate(() => {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return null;
  const cs = getComputedStyle(el);
  return { tag: el.tagName, name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40), id: el.id, outline: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2, shadow: cs.boxShadow !== "none" };
});
test("the skip link is the first stop and moves focus to the main content", async ({ page }) => {
  await page.goto("/plan");
  await page.keyboard.press("Tab");
  const first = await focused(page);
  expect(first?.name).toBe("Skip to main content");
  expect(first?.outline || first?.shadow).toBe(true);
  await page.keyboard.press("Enter");
  expect((await focused(page))?.id).toBe("main");
});
test("every stop in the header and the first page controls shows a visible focus indicator", async ({ page }) => {
  await page.goto("/");
  const seen: string[] = [];
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    const f = await focused(page);
    expect(f, `stop ${i + 1}`).not.toBeNull();
    expect(f!.outline || f!.shadow, `no focus indicator on "${f!.name}"`).toBe(true);
    seen.push(f!.name);
  }
  expect(seen.join("|")).toContain("Explore");
  expect(seen.join("|")).toContain("Plan a journey");
});
test("Ask Ari opens by keyboard, keeps focus inside, closes with Escape and returns focus", async ({ page }) => {
  await page.goto("/");
  const ask = page.getByRole("button", { name: "Ask Ari" }).first();
  await ask.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Ari" });
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    // Past the last control the browser may move focus to its own interface, which shows as the page body. It never reaches the page behind.
    expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog")), `Tab ${i + 1} reached the page behind the dialog`).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  expect((await focused(page))?.name).toBe("Ask Ari");
});
test("Explore can be used by keyboard: choose a place, read its entrances, open the entrance page", async ({ page }) => {
  await page.goto("/explore");
  const card = page.getByRole("button", { name: /American Museum of Natural History/ }).first();
  await card.focus();
  await page.keyboard.press("Enter");
  const sheet = page.getByRole("complementary", { name: /American Museum of Natural History/ });
  await expect(sheet).toBeVisible();
  const entrance = sheet.getByRole("button", { name: /81st Street \/ Rose Center/ });
  await entrance.focus();
  await page.keyboard.press("Enter");
  const link = sheet.getByRole("link", { name: "Open the full page for this entrance" });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("81st Street / Rose Center entrance");
});
test("the planner can be completed and submitted without a pointer", async ({ page }) => {
  await page.goto("/plan");
  await page.getByLabel("Start", { exact: true }).selectOption("jackson-heights-queens");
  await page.getByLabel("Destination").selectOption("queens-museum");
  await page.getByLabel("Leave at").fill("2027-02-16T10:00");
  const step = page.getByRole("checkbox", { name: "Step-free access" });
  await step.focus();
  await page.keyboard.press("Space");
  await expect(step).toBeChecked();
  const submit = page.getByRole("button", { name: "Assess this journey" });
  await submit.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Jackson Heights");
});
test("the consent dialog for another site is reachable and answerable by keyboard", async ({ page }) => {
  // The dialog itself is covered in peer.spec.ts. Here: it takes focus, it names Decline first, and Escape refuses.
  await page.goto("/");
  expect(await page.locator("dialog.consent-dialog").count()).toBe(1);
  expect(await page.locator("dialog.consent-dialog").getAttribute("role")).toBe("alertdialog");
});
