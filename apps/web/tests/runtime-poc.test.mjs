// Proof that the published AccessChain network runs on the official runtime.
// It loads the real manifest and network JSON, validates them with the runtime's own
// validator, registers the real site actions and runs the agent loop with a scripted
// model. No LLM provider is called. Run: npm test -w @accesschain/web
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../public/runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../public/runtime/kernel.js";
import { runAgent } from "../public/runtime/runner.js";
import { TraceBus } from "../public/runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";

const PUBLIC = new URL("../public/", import.meta.url);
const BASE = "http://127.0.0.1:5173";
const NETWORK = "accesschain_journey";

async function readJson(name) {
  return JSON.parse(await readFile(new URL(name, PUBLIC), "utf8"));
}

async function load() {
  const manifest = await readJson("agent-manifest.json");
  const config = await readJson("accesschain_journey.network.json");
  return { manifest, network: new AgentNetwork(config, NETWORK) };
}

// The page object the app publishes in the browser, backed by the real published data.
async function installPage() {
  const { createStaticPage } = await import("../public/console-page.js");
  globalThis.AccessChainPage = createStaticPage(await readJson("data/coverage.json"));
}

async function registry() {
  await installPage();
  const { registerActions } = await import("../public/site-actions.js");
  const actions = new ActionRegistry();
  await registerActions({ register: actions.register.bind(actions, { base: BASE, network: NETWORK }) });
  return actions;
}

function context(loaded, actions, model) {
  return {
    network: loaded.network,
    manifest: loaded.manifest,
    actions,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: model,
  };
}

test("published network passes the runtime's own validation", async () => {
  const { network } = await load();
  const result = validateNetwork(network);
  assert.deepEqual(result.errors, []);
  assert.equal(network.findFrontMan(), "journey_coordinator");
});

test("manifest declares the front agent and the network file", async () => {
  const { manifest } = await load();
  const entry = manifest.networks[0];
  assert.equal(entry.name, NETWORK);
  assert.equal(entry.front_man, "journey_coordinator");
  assert.equal(entry.hocon, "./accesschain_journey.network.json");
});

test("front agent delegates to the evidence agent, which calls a real site action", async () => {
  const loaded = await load();
  const actions = await registry();
  const model = new ScriptedModel([
    { tool: "evidence_agent", arguments: { request: "Which journeys can you assess?" } },
    { tool: "website_list_supported_journeys", arguments: {} },
    { text: "Three sample journeys are available: sample-queens, sample-inwood and sample-brooklyn." },
    { text: "I can assess sample-queens, sample-inwood and sample-brooklyn." },
  ]);
  const ctx = context(loaded, actions, model);
  const result = await runAgent(ctx, ctx.frontMan, "Which journeys can you assess?", null, []);

  // The front agent calls its sub-agent. Only the sub-agent is offered the journeys action.
  assert.ok(model.toolNames(0).includes("evidence_agent"));
  assert.ok(!model.toolNames(0).includes("website_list_supported_journeys"));
  assert.ok(model.toolNames(1).includes("website_list_supported_journeys"));
  const actionResult = model.toolResults(2)[0];
  assert.equal(actionResult.status, "succeeded");
  assert.deepEqual(actionResult.result.journeys.map((j) => j.id), ["sample-queens", "sample-inwood", "sample-brooklyn"]);
  assert.match(result.text, /sample-queens/);

  // The runtime recorded real agent and tool spans for this run.
  const ended = ctx.trace.events.filter((e) => e.phase === "end").map((e) => `${e.kind}:${e.agent || e.tool || ""}`);
  assert.ok(ended.includes("agent:journey_coordinator"), ended.join(", "));
  assert.ok(ended.includes("agent:evidence_agent"), ended.join(", "));
  assert.ok(ended.includes("tool:website_list_supported_journeys"), ended.join(", "));
});

test("the runtime refuses an invalid network before any model call", async () => {
  const { network } = await load();
  const broken = JSON.parse(JSON.stringify(network.config));
  broken.tools[0].tools = ["agent_that_does_not_exist"];
  const result = validateNetwork(new AgentNetwork(broken, NETWORK));
  assert.ok(result.errors.length > 0, "validator should report the missing agent reference");
});

test("an action argument the schema forbids is rejected, not run", async () => {
  const loaded = await load();
  const actions = await registry();
  const model = new ScriptedModel([
    { tool: "evidence_agent", arguments: { request: "x" } },
    { tool: "website_list_supported_journeys", arguments: { unexpected: true } },
    { text: "done" },
    { text: "done" },
  ]);
  const ctx = context(loaded, actions, model);
  await runAgent(ctx, ctx.frontMan, "x", null, []);
  const raw = model.calls[2].messages.filter((m) => m.role === "tool").map((m) => String(m.content));
  assert.ok(raw.length > 0);
  assert.ok(raw.every((text) => !text.includes('"status":"succeeded"')), raw.join(" | "));
  assert.match(raw[0], /Error from tool/);
});

test("proposing a journey request validates ids against the published coverage", async () => {
  const loaded = await load();
  const actions = await registry();
  const model = new ScriptedModel([
    { tool: "website_propose_journey_request", arguments: { originId: "atlantis", destinationId: "amnh" } },
    { text: "That start is not supported." },
  ]);
  const ctx = context(loaded, actions, model);
  await runAgent(ctx, ctx.frontMan, "From Atlantis to the Met", null, []);
  const raw = model.calls[1].messages.filter((m) => m.role === "tool").map((m) => String(m.content));
  assert.match(raw[0], /Error from tool/);
  assert.equal(globalThis.AccessChainPage.proposals.length, 0);
});

test("a valid proposal reaches the page object and is not applied by the agent", async () => {
  const loaded = await load();
  const actions = await registry();
  const proposal = { originId: "prospect-park-brooklyn", destinationId: "brooklyn-botanic-garden", departTime: "10:00", requirements: [{ kind: "step_free", level: "essential" }] };
  const model = new ScriptedModel([
    { tool: "website_propose_journey_request", arguments: proposal },
    { text: "I proposed the request. Please review it." },
  ]);
  const ctx = context(loaded, actions, model);
  await runAgent(ctx, ctx.frontMan, "Prospect Park to the botanic garden at 10, step-free", null, []);
  assert.deepEqual(globalThis.AccessChainPage.proposals, [proposal]);
  assert.equal(model.toolResults(1)[0].result.applied, false);
});

test("the page refuses a malformed time and records nothing", async () => {
  const loaded = await load();
  const actions = await registry();
  const before = globalThis.AccessChainPage.proposals.length;
  const model = new ScriptedModel([
    { tool: "website_propose_journey_request", arguments: { destinationId: "amnh", departTime: "25:99" } },
    { text: "That time is not valid." },
  ]);
  const ctx = context(loaded, actions, model);
  await runAgent(ctx, ctx.frontMan, "The Met at 25:99", null, []);
  const result = model.toolResults(1)[0];
  assert.equal(result.status, "succeeded");
  assert.equal(result.result.ok, false);
  assert.equal(globalThis.AccessChainPage.proposals.length, before);
});
