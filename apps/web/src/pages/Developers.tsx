import { useEffect, useState } from "react";
import { publicUrl } from "../lib/base";

interface Agent { name: string; function?: { description?: string }; tools?: unknown[] }

export default function Developers() {
  const [agents, setAgents] = useState<Agent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  return (
    <div className="wrap section">
      <p className="eyebrow">Developers</p>
      <h1>The AccessChain agent network</h1>
      <p className="lead">Everything an agent site needs to discover and run this network is published as plain files. The developer portal will grow with the package and benchmark.</p>
      <h2>Published files</h2>
      <ul className="file-list">
        {files.map(([file, what]) => (<li key={file}><a href={publicUrl(file as string)}><code>{file}</code></a> <span className="muted">{what}</span></li>))}
      </ul>
      <p className="small">Network URL for another agentic site: <code>{origin}{publicUrl("accesschain_journey")}</code></p>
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
