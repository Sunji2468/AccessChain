import { useEffect, useState } from "react";
import { publicUrl } from "../lib/base";

interface Agent { name: string; function?: { description?: string }; tools?: unknown[] }

export default function Developers() {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bench, setBench] = useState<{ cases: number; passed: number; failed: number } | null>(null);
  useEffect(() => {
    fetch(publicUrl("accessbench.json"), { credentials: "omit" }).then((r) => (r.ok ? r.json() : null)).then((b) => b && setBench({ cases: b.cases, passed: b.passed, failed: b.failed })).catch(() => setBench(null));
  }, []);
  useEffect(() => {
    fetch(publicUrl("accesschain_journey.network.json"), { credentials: "omit" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((n: { tools: Agent[] }) => setAgents(n.tools))
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  const origin = typeof location === "undefined" ? "" : location.origin;
  const files = [
    ["agent-manifest.json", "Site manifest: networks, router, peer policy, actions"],
    ["accesschain_journey.network.json", "Resolved agent network (data only)"],
    ["accesschain_journey.hocon", "Source network in HOCON"],
    ["links.json", "Peer-network link map"],
    ["bridge/action-bridge.html", "Action bridge other agent sites load"],
    ["agent-console.html", "Official runtime UI with its model settings"],
  ];
  const REPO = "https://github.com/Sunji2468/AccessChain";
  return (
    <div className="wrap section">
      <p className="eyebrow">Developers</p>
      <h1>Agent network and developer tools</h1>
      <p className="lead">Everything an agent site needs to discover and run this network is published as plain files. Consumer pages do not depend on anything here.</p>
      <div className="dev-grid">
        <section className="dev-card" aria-labelledby="dev-net">
          <h2 id="dev-net">Network</h2>
          <p className="small">Network URL for another agentic site: <code>{origin}{publicUrl("accesschain_journey")}</code></p>
          <p className="small muted">Peer links are listed in <code>links.json</code>. Peer-network calls and bring-your-own-key consent are not built yet.</p>
        </section>
        <section className="dev-card" aria-labelledby="dev-rt">
          <h2 id="dev-rt">Runtime</h2>
          <p className="small">The official nsDeploy browser runtime runs the agents in this browser. Its own console shows the model settings and every agent step.</p>
          <p className="small"><a href={publicUrl("agent-console.html")}>Open the agent console</a></p>
        </section>
        <section className="dev-card" aria-labelledby="dev-interop">
          <h2 id="dev-interop">Interoperability testing</h2>
          <p className="small">Run the official conformance check against the deployed site with <code>npm run agent:check</code> and the checker in the vendored runtime repository.</p>
          <p className="small muted">Status: the check passed locally on an early proof of concept only. It has not been re-run on the final public site, so no conformance is claimed.</p>
        </section>
        <section className="dev-card" aria-labelledby="dev-bench">
          <h2 id="dev-bench">Benchmark</h2>
          <p className="small">AccessBench is a public set of journey and entrance cases. Each case states the rule it checks and the answer it should get. {bench ? <>The deterministic engine currently passes <strong>{bench.passed} of {bench.cases}</strong> cases.</> : "Results could not be loaded."}</p>
          <p className="small muted">The cases were written by the same team as the engine, so they check that the stated rules hold. They do not measure accuracy in the real world, and no language-model results exist yet.</p>
          <p className="small"><a href={publicUrl("accessbench.json")}>Results (JSON)</a> · <a href={`${REPO}/blob/main/packages/core/bench/accessbench.ts`}>Cases</a> · run <code>npm run bench -w @accesschain/core</code></p>
        </section>
        <section className="dev-card" aria-labelledby="dev-schema">
          <h2 id="dev-schema">Entrance record schema</h2>
          <p className="small">Venues describe each entrance in the AccessChain Entrance Record format, with a JSON Schema and validator in <code>@accesschain/core</code>.</p>
          <p className="small"><a href={`${REPO}/blob/main/packages/core/schema/entrance-record.schema.json`}>JSON Schema</a> · <a href={`${REPO}/blob/main/packages/core/examples/riverside-museum.entrance-record.json`}>Example record</a></p>
        </section>
      </div>
      <h2>Published files</h2>
      <ul className="file-list">
        {files.map(([file, what]) => (<li key={file}><a href={publicUrl(file as string)}><code>{file}</code></a> <span className="muted">{what}</span></li>))}
      </ul>
      <h2>Agents in the live network file</h2>
      {error && <p role="alert">Could not read the network file ({error}).</p>}
      {!agents && !error && <p role="status">Loading…</p>}
      {agents && (
        <ul className="agent-list">
          {agents.filter((a) => a.function).map((a) => (
            <li key={a.name}><h3><code>{a.name}</code></h3><p className="small">{a.function?.description}</p></li>
          ))}
        </ul>
      )}
      <p className="small muted">This list is read from the published network file, not written by hand here.</p>
    </div>
  );
}
