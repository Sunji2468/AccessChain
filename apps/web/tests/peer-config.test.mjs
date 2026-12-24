// The add-peer command edits the HOCON source. Building that source must give the same partner wiring as the JSON helper
// the browser tests use, and the published files must still call no partner.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cp, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { peerParts, withPeerJson, withPeerSource } from "../scripts/peer-config.mjs";
const PUBLIC = new URL("../public/", import.meta.url);
const BUILD = new URL("../../../vendor/agentify-website/scripts/build_network.mjs", import.meta.url).pathname;
const RUNTIME = new URL("../../../vendor/agentify-website/runtime", import.meta.url).pathname;
const PEER = "http://127.0.0.1:5180/visitor_desk";
test("the published files call no partner", async () => {
  const manifest = JSON.parse(await readFile(new URL("agent-manifest.json", PUBLIC), "utf8"));
  const network = JSON.parse(await readFile(new URL("accesschain_journey.network.json", PUBLIC), "utf8"));
  assert.deepEqual(manifest.allowed_peers, []);
  assert.equal(network.link_labels, undefined);
  assert.ok(!JSON.stringify(network).includes("127.0.0.1"));
});
test("a partner must use https, except on this computer", () => {
  assert.throws(() => peerParts("http://partner.example/visitor_desk", "x"), /https/);
  assert.throws(() => peerParts("https://partner.example/", "x"), /network name/);
  assert.equal(peerParts("https://partner.example/stay/desk", "x").toolName, "stay_desk");
});
test("building the edited source matches the JSON helper", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "peer-"));
  const hocon = await readFile(new URL("accesschain_journey.hocon", PUBLIC), "utf8");
  const manifestText = await readFile(new URL("agent-manifest.json", PUBLIC), "utf8");
  const edited = withPeerSource(hocon, manifestText, PEER, "Riverside Desk");
  for (const f of ["links.json", "site-actions.js", "console-page.js", "bridge"]) await cp(new URL(f, PUBLIC), path.join(dir, f), { recursive: true }).catch(() => {});
  await writeFile(path.join(dir, "accesschain_journey.hocon"), edited.hocon);
  await writeFile(path.join(dir, "agent-manifest.json"), edited.manifest);
  execFileSync("node", [BUILD, path.join(dir, "accesschain_journey.hocon"), "--manifest", path.join(dir, "agent-manifest.json"), "--runtime", RUNTIME], { stdio: "pipe" });
  const built = JSON.parse(await readFile(path.join(dir, "accesschain_journey.network.json"), "utf8"));
  const builtManifest = JSON.parse(await readFile(path.join(dir, "agent-manifest.json"), "utf8"));
  const expected = withPeerJson(JSON.parse(await readFile(new URL("accesschain_journey.network.json", PUBLIC), "utf8")), JSON.parse(manifestText), PEER, "Riverside Desk");
  const front = (n) => n.tools.find((t) => t.name === "journey_coordinator");
  assert.deepEqual([...front(built).tools].sort(), [...front(expected.network).tools].sort());
  assert.deepEqual(built.link_labels, expected.network.link_labels);
  assert.deepEqual(builtManifest.allowed_peers, expected.manifest.allowed_peers);
  assert.equal(builtManifest.peer_policy.mode, "closed");
  assert.match(front(built).instructions, /hand off with visitor_desk/);
});
