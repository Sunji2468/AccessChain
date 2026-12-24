import { Link } from "react-router-dom";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";

/** Interim page for the assessment route until the results experience replaces it. */
export default function RequestSummary() {
  const coverage = useCoverage();
  const { draft } = usePlanner();
  const label = (id: string, text: string) => (coverage.status === "ready" ? coverage.coverage.locations.find((l) => l.id === id)?.label : undefined) ?? (text.trim() || "Not set");
  return (
    <div className="wrap section">
      <p className="eyebrow">Your request</p>
      <h1>Request received</h1>
      <dl className="kv">
        <dt>Start</dt><dd>{label(draft.originId, draft.originText)}</dd>
        <dt>Destination</dt><dd>{label(draft.destinationId, draft.destinationText)}</dd>
        <dt>Leave</dt><dd>{draft.departAt || "Not set"}</dd>
        <dt>Return</dt><dd>{draft.returnAt || "No return requested"}</dd>
        {draft.requirements.filter((r) => r.included).map((r) => (<div key={r.kind} className="kv-row"><dt>{r.kind.replace(/_/g, " ")}</dt><dd>{r.level}{r.kind === "max_walk" ? `, ${r.maxMeters} m` : ""}</dd></div>))}
      </dl>
      <p><Link className="btn secondary" to="/plan">Back to the form</Link></p>
    </div>
  );
}
