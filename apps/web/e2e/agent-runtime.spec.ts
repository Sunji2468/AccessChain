import { expect, test } from "@playwright/test";

// Drives the official runtime UI in a real browser. It proves the published network
// loads, the front agent delegates to a sub-agent, and the sub-agent runs a real
// registered site action. The router is the runtime's labeled mock, so this checks
// execution plumbing, not language-model quality.
test("published network executes on the official runtime in a browser", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/agent-console.html");
  await expect(page.locator("#assistant-status")).toContainText("Runtime ready");
  await expect(page.getByText("MOCK LLM")).toBeVisible();

  await page.locator("#ns-input").fill("Which journeys can you assess?");
  await page.locator("#ns-input").press("Enter");

  // The answer is built from the real tool result returned by the site action.
  await expect(page.locator("#ns-msgs")).toContainText("sample-queens", { timeout: 20_000 });

  const trace = await page.evaluate(() => {
    const t = (window as any).__nsweb.trace;
    return t.events.filter((e: any) => e.phase === "end").map((e: any) => `${e.kind}:${e.agent ?? e.tool ?? ""}`);
  });
  expect(trace).toEqual(expect.arrayContaining([
    "agent:journey_coordinator",
    "agent:evidence_agent",
    "tool:website_list_supported_journeys",
  ]));
  expect(errors).toEqual([]);
});
