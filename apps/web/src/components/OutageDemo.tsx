import { useEffect, useMemo, useRef, useState } from "react";
import { CONDITION_LABEL, JOURNEY_LABEL, diffAssessments } from "@accesschain/core";
import { runDemo } from "../data/illustrative";
import { useAri } from "../state/ari";
import { StatusBadge } from "./StatusBadge";

/** The central problem in one interaction. The engine here is the real @accesschain/core engine. */
export function OutageDemo() {
  const [outage, setOutage] = useState(false);
  const { setPageState } = useAri();
  const result = useMemo(() => runDemo(outage), [outage]);
  const before = useMemo(() => runDemo(false).assessment, []);
  const [announcement, setAnnouncement] = useState("");
  const first = useRef(true);

  useEffect(() => {
    setPageState(outage ? (result.comparison[0]?.journeyId === "demo-alt" ? "alternative" : "barrier") : null);
    if (first.current) {
      first.current = false;
      return;
    }
    if (outage) {
      const change = diffAssessments(before, result.assessment).changes[0];
      setAnnouncement(change ? `${change.label} changed from ${CONDITION_LABEL[change.from]} to ${CONDITION_LABEL[change.to]}. An alternative is shown below.` : "No segment changed.");
    } else {
      setAnnouncement("The outage was removed. Every essential segment is supported by the illustrative evidence again.");
    }
  }, [outage, before, result, setPageState]);

  const { assessment, comparison } = result;
  const alternative = comparison.find((c) => c.journeyId === "demo-alt");

  return (
    <div className="demo">
      <div className="demo-head">
        <p className="tag synthetic">Illustrative example · synthetic data</p>
        <button type="button" className="btn" aria-pressed={outage} onClick={() => setOutage((v) => !v)}>
          {outage ? "Remove the elevator outage" : "Report an elevator outage at the station"}
        </button>
      </div>

      <ol className="route-list" aria-label="Segments of the illustrative journey">
        {assessment.segments.map((s) => (
          <li key={s.segmentId} data-condition={s.condition} className="route-stop">
            <span className="dot" aria-hidden="true" />
            <div>
              <div className="stop-head">
                <h3>{s.label}</h3>
                <StatusBadge condition={s.condition} />
              </div>
              <p className="small muted">{s.condition === "supported" ? "Current supporting evidence recorded." : s.explanation}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="demo-summary" data-condition={assessment.condition}>
        <StatusBadge condition={assessment.condition} label={JOURNEY_LABEL[assessment.condition]} />
        <p className="small muted">{assessment.disclaimer}</p>
      </div>

      {outage && alternative && (
        <section className="alt" aria-labelledby="alt-title">
          <h3 id="alt-title">An alternative, evaluated on its own evidence</h3>
          <p className="alt-line"><strong>{alternative.label}.</strong> {alternative.tradeoff}</p>
          <ul className="small">
            {alternative.assessment.recheck.map((r) => (
              <li key={`${r.segmentId}-${r.requirementId ?? "j"}`}>
                <StatusBadge condition={r.condition} /> {assessment.segments.length ? alternative.assessment.segments.find((s) => s.segmentId === r.segmentId)?.label ?? r.segmentId : r.segmentId}: {r.action}
              </li>
            ))}
          </ul>
          <p className="small muted">Removing one barrier does not make the alternative accessible. Every segment is checked again, and anything without evidence stays unverified.</p>
        </section>
      )}
      <p className="visually-hidden" role="status">{announcement}</p>
    </div>
  );
}
