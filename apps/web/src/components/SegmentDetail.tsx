import { CONDITION_LABEL, type Assessment, type SegmentAssessment, type Source, type Observation } from "@accesschain/core";
import type { FixtureJourney } from "../data/fixtureTypes";
import { REQUIREMENT_LABEL } from "../lib/format";
import { useAri } from "../state/ari";
import { EvidenceItem } from "./EvidenceItem";
import { StatusBadge } from "./StatusBadge";

export interface DetailProps {
  segment: SegmentAssessment;
  assessment: Assessment;
  entry: FixtureJourney;
  observations: Map<string, Observation>;
  sources: Map<string, Source>;
  recheckActions: string[];
  selfAttested: boolean;
  onSelfAttest: (value: boolean) => void;
}

/** Everything known about one segment: why it has its condition, the evidence, and what is still uncertain. */
export function SegmentDetail({ segment, assessment, entry, observations, sources, recheckActions, selfAttested, onSelfAttest }: DetailProps) {
  const { openPanel } = useAri();
  const meta = entry.segmentMeta[segment.segmentId];
  const known = segment.requirements.filter((r) => r.condition === "supported" || r.condition === "barrier");
  const uncertain = segment.requirements.filter((r) => r.condition !== "supported" && r.condition !== "barrier");

  return (
    <div className="seg-detail" id={`detail-${segment.segmentId}`}>
      {segment.requirements.length === 0 && <p className="small">None of your requirements apply to this part, so nothing was assessed here.</p>}

      {segment.segmentKind === "departure" && (
        <label className="check-line">
          <input type="checkbox" checked={selfAttested} onChange={(e) => onSelfAttest(e.target.checked)} />
          <span>I confirm that the way out of my home has no stairs. <span className="muted small">Only you can say this, so it counts for this part only.</span></span>
        </label>
      )}

      {segment.requirements.map((r) => (
        <section key={r.requirementId} className="req-block" aria-label={`${REQUIREMENT_LABEL[r.kind]} at ${segment.label}`}>
          <div className="stop-head">
            <h4>{REQUIREMENT_LABEL[r.kind]}</h4>
            <StatusBadge condition={r.condition} />
          </div>
          <p>{r.explanation}</p>
          {r.condition === "conflicting" ? (
            <div className="conflict" role="group" aria-label="Conflicting sources side by side">
              {(["supports", "contradicts"] as const).map((side) => {
                const items = r.evidence.filter((e) => observations.get(e.observationId)?.finding === (side === "supports" ? "supported" : "barrier"));
                return (
                  <div key={side}>
                    <h5>{side === "supports" ? "Says it is available" : "Reports a barrier"}</h5>
                    {items.map((e) => {
                      const o = observations.get(e.observationId);
                      return o ? <EvidenceItem key={o.id} observation={o} source={sources.get(o.sourceId)} role={e.role} asOf={assessment.assessedAt} /> : null;
                    })}
                  </div>
                );
              })}
            </div>
          ) : (
            r.evidence.map((e) => {
              const o = observations.get(e.observationId);
              if (!o) {
                return e.observationId.startsWith("walk:") ? (
                  <p key={e.observationId} className="small muted">Calculated from the distance recorded for this segment.</p>
                ) : null;
              }
              return <EvidenceItem key={e.observationId} observation={o} source={sources.get(o.sourceId)} role={e.role} asOf={assessment.assessedAt} />;
            })
          )}
        </section>
      ))}

      {segment.requirements.length > 0 && (
        <div className="known-grid">
          <section aria-label="What is known">
            <h4>Known</h4>
            {known.length === 0 ? <p className="small muted">Nothing is established for this part yet.</p> : (
              <ul className="small">{known.map((r) => <li key={r.requirementId}>{REQUIREMENT_LABEL[r.kind]}: {CONDITION_LABEL[r.condition].toLowerCase()}.</li>)}</ul>
            )}
          </section>
          <section aria-label="What is uncertain">
            <h4>Still uncertain</h4>
            {uncertain.length === 0 ? <p className="small muted">Nothing is left uncertain here.</p> : (
              <ul className="small">{uncertain.map((r) => <li key={r.requirementId}>{REQUIREMENT_LABEL[r.kind]}: {CONDITION_LABEL[r.condition].toLowerCase()}.</li>)}</ul>
            )}
            {recheckActions.length > 0 && <ul className="small">{recheckActions.map((a) => <li key={a}>{a}</li>)}</ul>}
          </section>
        </div>
      )}

      {meta?.equipment && meta.equipment.length > 0 && (
        <details>
          <summary>Elevators this part depends on ({meta.equipment.length})</summary>
          <ul className="small">{meta.equipment.map((e) => <li key={e.no}><code>{e.no}</code> {e.serving} {e.redundant ? "(adjacent elevator listed as alternative)" : "(no alternative elevator listed)"}</li>)}</ul>
        </details>
      )}
      {meta?.note && <p className="small muted">{meta.note}</p>}
      {meta?.scheduledMinutes !== undefined && (
        <p className="small muted">
          About {meta.scheduledMinutes} minutes in the vehicle. {meta.scheduledMethod} Based on {meta.scheduledTrips} scheduled trips. This is the timetable, not a live prediction.
        </p>
      )}

      <div className="btn-row">
        <button type="button" className="btn secondary small" onClick={() => openPanel(`${segment.label} (${CONDITION_LABEL[segment.condition]})`)}>Ask Ari about this part</button>
      </div>
    </div>
  );
}
