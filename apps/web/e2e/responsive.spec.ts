import { expect, test } from "@playwright/test";

const WIDTHS = [320, 375, 390, 768, 1024, 1440];
const PAGES = ["/", "/home", "/plan", "/explore", "/developers", "/settings", "/journeys", "/saved"];

for (const width of WIDTHS) {
  test(`no horizontal scrolling at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of PAGES) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} overflows by ${overflow}px at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}

test("bottom navigation shows on phones and hides on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeHidden();
});

test("resizing with the Ari panel open keeps it usable", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/plan");
  await page.getByRole("button", { name: "Ask Ari" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Ari" });
  await expect(dialog).toBeVisible();
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(321);
  await expect(page.getByLabel("Describe your trip")).toBeVisible();
});
