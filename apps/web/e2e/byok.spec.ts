import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type Request } from "@playwright/test";
const KEY = "gsk_test_key_for_accesschain_e2e";
/** A stand-in for the provider's OpenAI-compatible endpoint. It records what it was sent. */
async function fakeProvider(page: Page) {
  const seen: Array<{ url: string; auth: string | undefined; body: string }> = [];
  await page.route("https://api.groq.com/**", async (route) => {
    const req = route.request();
    if (req.method() !== "POST") { await route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, OPTIONS" } }); return; }
    seen.push({ url: req.url(), auth: req.headers()["authorization"], body: req.postData() ?? "" });
    const wantsStream = /"stream":\s*true/.test(req.postData() ?? "");
    if (wantsStream) {
      const chunk = (d: unknown) => `data: ${JSON.stringify(d)}\n\n`;
      await route.fulfill({ status: 200, contentType: "text/event-stream", headers: { "access-control-allow-origin": "*" }, body: chunk({ id: "1", object: "chat.completion.chunk", choices: [{ index: 0, delta: { role: "assistant", content: "Hello from the stand-in model." }, finish_reason: null }] }) + chunk({ id: "1", object: "chat.completion.chunk", choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }) + "data: [DONE]\n\n" });
    } else {
      await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ id: "1", object: "chat.completion", model: "stand-in", choices: [{ index: 0, message: { role: "assistant", content: "Hello from the stand-in model." }, finish_reason: "stop" }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }) });
    }
  });
  return seen;
}
async function openSettings(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ask Ari" }).first().click();
  await page.getByText("AI model settings (optional)").click();
}
test("without a key the agents run in labeled demonstration mode", async ({ page }) => {
  await openSettings(page);
  await expect(page.getByText("Using demonstration mode")).toBeVisible();
  await page.getByLabel("Describe your trip").fill("Which sample journeys can you assess?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("log", { name: "Conversation with Ari" })).toContainText("Demonstration mode", { timeout: 20_000 });
});
test("a visitor's own key runs the network on their model and goes only to that provider", async ({ page }) => {
  const seen = await fakeProvider(page);
  const others: Array<{ url: string; auth?: string }> = [];
  page.on("request", (r: Request) => { const h = r.headers()["authorization"]; if ((h ?? "").includes(KEY) || r.url().includes(KEY) || (r.postData() ?? "").includes(KEY)) others.push({ url: r.url(), ...(h ? { auth: h } : {}) }); });
  await openSettings(page);
  await page.getByLabel("API key").fill(KEY);
  await expect(page.getByText(/agree that what you type to Ari/)).toContainText("api.groq.com");
  await page.getByRole("button", { name: "Save key and use my model" }).click();
  await expect(page.getByText(/Ari now uses your model at api\.groq\.com/)).toBeVisible();
  await page.getByLabel("Describe your trip").fill("This is an automated check of this site. Please use one of your tools to help me.");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("log", { name: "Conversation with Ari" })).toContainText("Hello from the stand-in model.", { timeout: 30_000 });
  await expect(page.getByRole("log", { name: "Conversation with Ari" })).toContainText("using your own key");
  expect(seen.length).toBeGreaterThan(0);
  for (const s of seen) { expect(s.auth).toBe(`Bearer ${KEY}`); expect(s.url).toMatch(/^https:\/\/api\.groq\.com\//); }
  // The agents' instructions went with the request, and the key went nowhere else.
  expect(seen.some((s) => /journey_coordinator|accessib/i.test(s.body))).toBe(true);
  expect(others.every((o) => o.url.startsWith("https://api.groq.com/"))).toBe(true);
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(KEY);
});
test("the key is stored only when the visitor asks, and can be removed", async ({ page }) => {
  await fakeProvider(page);
  await openSettings(page);
  await page.getByLabel("API key").fill(KEY);
  await page.getByLabel("Remember this key on this device").check();
  await page.getByRole("button", { name: "Save key and use my model" }).click();
  expect(await page.evaluate(() => localStorage.getItem("accesschain.model.v1"))).toContain(KEY);
  await page.getByRole("button", { name: "Remove my key" }).click();
  expect(await page.evaluate(() => localStorage.getItem("accesschain.model.v1"))).toBeNull();
  await expect(page.getByText("Using demonstration mode")).toBeVisible();
});
test("an unrecognized key asks for the provider instead of guessing", async ({ page }) => {
  await openSettings(page);
  await page.getByLabel("API key").fill("not-a-known-prefix");
  await page.getByRole("button", { name: "Save key and use my model" }).click();
  await expect(page.getByText(/not recognized/)).toBeVisible();
});
test("axe: the model settings panel", async ({ page }) => {
  await openSettings(page);
  const results = await new AxeBuilder({ page }).include("dialog.ari-panel").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
});
