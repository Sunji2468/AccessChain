import { expect, test } from "@playwright/test";

test("Ari's natural-language request runs the agent network and only proposes values", async ({ page }) => {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Ask Ari" }).first().click();
  await page.getByLabel("Describe your trip").fill("From Prospect Park to the Brooklyn Botanic Garden at 10am, step-free, and return at 4pm.");
  await page.getByRole("button", { name: "Send" }).click();

  const log = page.getByRole("log", { name: "Conversation with Ari" });
  await expect(log).toContainText("Nothing is applied until you review", { timeout: 20_000 });
  await expect(log).toContainText("Demonstration mode");

  // The disclosure lists real runtime events.
  await log.getByText(/Behind this answer/).click();
  await expect(log).toContainText("Agent journey_coordinator");
  await expect(log).toContainText("Site action website_propose_journey_request");

  // The form is untouched until the visitor applies the proposal.
  await page.getByRole("button", { name: "Review on the form" }).click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue("");
  await expect(page.getByRole("heading", { name: "Ari proposed these values" })).toBeVisible();
  await page.getByRole("button", { name: "Apply to the form" }).click();
  await expect(page.getByLabel("Start", { exact: true })).toHaveValue("prospect-park-brooklyn");
  await expect(page.getByLabel("Destination")).toHaveValue("brooklyn-botanic-garden");
  await expect(page.getByRole("checkbox", { name: "Step-free access" })).toBeChecked();
});

test("the planner is fully usable with Ari turned off", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Turn Ari off" }).check({ force: true });
  await page.goto("/plan");
  await expect(page.getByRole("button", { name: "Ask Ari" })).toHaveCount(0);
  await page.getByRole("button", { name: "Jackson Heights to Queens Museum" }).click();
  await expect(page.getByLabel("Destination")).toHaveValue("queens-museum");
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Jackson Heights");
});

test("the form reports errors in a summary and keeps essential needs separate from preferences", async ({ page }) => {
  await page.goto("/plan");
  await page.getByRole("button", { name: "Assess this journey" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Please fix" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Places to rest" }).check();
  const group = page.getByRole("radiogroup", { name: "Places to rest: how important" });
  await group.getByRole("radio", { name: "Preference" }).check({ force: true });
  await expect(group.getByRole("radio", { name: "Preference" })).toBeChecked();
  await expect(group.getByRole("radio", { name: "Essential" })).not.toBeChecked();
});

test("reduced motion setting is applied to the document", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("radio", { name: "Reduce motion" }).check({ force: true });
  await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
});
