import { expect, test, type Page, type Request } from "@playwright/test";
// @ts-expect-error plain JS helper shared with the add-peer command
import { withPeerJson } from "../scripts/peer-config.mjs";
const KEY = "gsk_peer_test_key";
const PEER = "http://127.0.0.1:5180/visitor_desk";
const LABEL = "Riverside Museum Visitor Desk (demonstration)";
/** Serves AccessChain's own files with the partner added, exactly as `npm run peer:add` would publish them. */
async function withPartner(page: Page) {
  await page.route("**/accesschain_journey.network.json", async (route) => {
    const r = await route.fetch();
    const manifest = await (await page.request.get("/agent-manifest.json")).json();
    await route.fulfill({ response: r, body: JSON.stringify(withPeerJson(await r.json(), manifest, PEER, LABEL).network) });
  });
  await page.route("**/agent-manifest.json", async (route) => {
    if (!route.request().url().startsWith("http://127.0.0.1:5173/")) return route.fallback();
    const r = await route.fetch();
    const network = await (await page.request.get("/accesschain_journey.network.json")).json();
    await route.fulfill({ response: r, body: JSON.stringify(withPeerJson(network, await r.json(), PEER, LABEL).manifest) });
  });
}
/** A stand-in for the visitor's model. The coordinator hands off to the peer once, then reports what came back. */
async function provider(page: Page) {
  const calls: string[] = [];
  await page.route("https://api.groq.com/**", async (route) => {
    const req = route.request();
    const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "POST, OPTIONS" };
    if (req.method() !== "POST") return route.fulfill({ status: 204, headers: cors });
    const body = JSON.parse(req.postData() ?? "{}") as { messages: Array<{ role: string; content: string | null }>; tools?: Array<{ function: { name: string } }>; stream?: boolean };
    const system = String(body.messages.find((m) => m.role === "system")?.content ?? "");
    const hasToolResult = body.messages.some((m) => m.role === "tool");
    const toolNames = (body.tools ?? []).map((t) => t.function.name);
    let message: Record<string, unknown>;
    if (/Visitor Desk of the Riverside/.test(system)) { calls.push("peer"); message = { role: "assistant", content: "This is a demonstration site. The east entrance has a ramp." }; }
    else if (!hasToolResult && toolNames.includes("visitor_desk")) { calls.push("coordinator-handoff"); message = { role: "assistant", content: null, tool_calls: [{ id: "call_1", type: "function", function: { name: "visitor_desk", arguments: JSON.stringify({ request: "Which entrance has a ramp?" }) } }] }; }
    else { calls.push("coordinator-final"); const tool = body.messages.filter((m) => m.role === "tool").map((m) => String(m.content)).join(" "); message = { role: "assistant", content: /declined/i.test(tool) ? "You declined, so I did not ask the other site." : "The other site says: the east entrance has a ramp." }; }
    const finish = message["tool_calls"] ? "tool_calls" : "stop";
    if (body.stream) {
      const chunk = (d: unknown) => `data: ${JSON.stringify(d)}\n\n`;
      const delta = message["tool_calls"] ? { role: "assistant", tool_calls: (message["tool_calls"] as Array<Record<string, unknown>>).map((t, i) => ({ index: i, ...t })) } : { role: "assistant", content: message["content"] };
      return route.fulfill({ status: 200, contentType: "text/event-stream", headers: cors, body: chunk({ id: "1", object: "chat.completion.chunk", choices: [{ index: 0, delta, finish_reason: null }] }) + chunk({ id: "1", object: "chat.completion.chunk", choices: [{ index: 0, delta: {}, finish_reason: finish }] }) + "data: [DONE]\n\n" });
    }
    return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ id: "1", object: "chat.completion", model: "stand-in", choices: [{ index: 0, message, finish_reason: finish }], usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 } }) });
  });
  return calls;
}
async function ready(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Ask Ari" }).first().click();
  await page.getByText("AI model settings (optional)").click();
  await page.getByLabel("API key").fill(KEY);
  await page.getByRole("button", { name: "Save key and use my model" }).click();
}
async function ask(page: Page) {
  await page.getByLabel("Describe your trip").fill("Ask the Riverside Museum desk which entrance has a ramp.");
  await page.getByRole("button", { name: "Send" }).click();
}
test("a partner on another origin is contacted only after the visitor allows it", async ({ page }) => {
  await withPartner(page);
  const calls = await provider(page);
  const peerRequests: string[] = [];
  page.on("request", (r: Request) => { if (r.url().startsWith("http://127.0.0.1:5180/")) peerRequests.push(r.url()); });
  await ready(page);
  await ask(page);
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  await expect(dialog).toContainText(LABEL);
  await expect(dialog).toContainText("127.0.0.1:5180");
  await expect(dialog).toContainText("run by someone else");
  expect(peerRequests).toEqual([]); // nothing fetched before the visitor answers
  await dialog.getByRole("button", { name: "Allow this once" }).click();
  const log = page.getByRole("log", { name: "Conversation with Ari" });
  await expect(log).toContainText("The other site says: the east entrance has a ramp.", { timeout: 30_000 });
  expect(peerRequests.some((u) => u.endsWith("/agent-manifest.json"))).toBe(true);
  expect(calls).toContain("peer");
  await log.getByText(/Behind this answer/).click();
  await expect(log).toContainText("Peer network 127.0.0.1:5180");
});
test("declining sends nothing to the partner and the answer says so", async ({ page }) => {
  await withPartner(page);
  const calls = await provider(page);
  const peerRequests: string[] = [];
  page.on("request", (r: Request) => { if (r.url().startsWith("http://127.0.0.1:5180/")) peerRequests.push(r.url()); });
  await ready(page);
  await ask(page);
  await page.getByRole("alertdialog").getByRole("button", { name: "Decline" }).click();
  await expect(page.getByRole("log", { name: "Conversation with Ari" })).toContainText("You declined, so I did not ask the other site.", { timeout: 30_000 });
  expect(peerRequests).toEqual([]);
  expect(calls).not.toContain("peer");
});
test("pressing Escape on the consent dialog counts as a refusal", async ({ page }) => {
  await withPartner(page);
  await provider(page);
  await ready(page);
  await ask(page);
  await expect(page.getByRole("alertdialog")).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("log", { name: "Conversation with Ari" })).toContainText("You declined", { timeout: 30_000 });
});
