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

// The page object the app publishes in the browser, backed by the real data file.
async function installPage() {
  const data = await readJson("data/supported-journeys.json");
  globalThis.AccessChainPage = {
    listSupportedJourneys: () => ({ provenance: data.provenance, journeys: data.journeys }),
  };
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
    { text: "Two synthetic sample journeys are available: poc-1 and poc-2." },
    { text: "I can assess poc-1 and poc-2. Both are synthetic runtime-check data." },
  ]);
  const ctx = context(loaded, actions, model);
  const result = await runAgent(ctx, ctx.frontMan, "Which journeys can you assess?", null, []);

  // The front agent can only call its sub-agent; the sub-agent alone sees the action.
  assert.deepEqual(model.toolNames(0), ["evidence_agent"]);
  assert.ok(model.toolNames(1).includes("website_list_supported_journeys"));
  const actionResult = model.toolResults(2)[0];
  assert.equal(actionResult.status, "succeeded");
  assert.deepEqual(actionResult.result.journeys.map((j) => j.id), ["poc-1", "poc-2"]);
  assert.match(result.text, /poc-1/);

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
