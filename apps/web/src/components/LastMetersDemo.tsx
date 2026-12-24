import { useMemo, useState } from "react";
import { DEMO_ENTRANCES, runEntranceDemo } from "../data/illustrativeEntrance";
import { useAri } from "../state/ari";
import { StatusBadge } from "./StatusBadge";
import { useEffect } from "react";

const tidy = (t?: string) => (t ? t.replace(/^[a-z_ ]+: /, "").replace(/^./, (c) => c.toUpperCase()) : undefined);
const PICTURE: Record<string, string> = { main: "Stairs", east: "Ramp", north: "Staff door" };

/** Three entrances of one building, judged by the real engine on invented evidence. */
export function LastMetersDemo() {
  const [closed, setClosed] = useState(false);
  const { setPageState } = useAri();
  const choice = useMemo(() => runEntranceDemo(closed), [closed]);
  useEffect(() => {
    setPageState(closed ? "barrier" : "alternative");
    return () => setPageState(null);
  }, [closed, setPageState]);

  return (
    <div className="lm">
      <div className="lm-head">
        <div>
          <p className="tag synthetic">Illustrative scenario · synthetic data</p>
          <h3 className="lm-title">Riverside Museum</h3>
          <p className="small muted">Described as wheelchair accessible. You need step-free entry and would rather not call for help.</p>
        </div>
        <button type="button" className="btn secondary" aria-pressed={closed} onClick={() => setClosed((v) => !v)}>
          {closed ? "Reopen the east entrance" : "Close the east entrance"}
        </button>
      </div>

      <ol className="tickets" aria-label="Entrances of the illustrative museum">
        {choice.ranked.map((r) => {
          const e = DEMO_ENTRANCES.find((x) => x.id === r.entranceId)!;
          const best = r.entranceId === choice.recommendedId;
          return (
            <li key={r.entranceId} className="ticket" data-condition={r.condition} data-best={best}>
              <div className="ticket-top">
                <span className="ticket-kind" aria-hidden="true">{PICTURE[e.id]}</span>
                <StatusBadge condition={r.condition} />
              </div>
              <h4>{e.name}</h4>
              <p className="small">{e.description}</p>
              <p className="small muted ticket-note">{r.condition === "barrier" ? r.assessment.segments.flatMap((s) => s.requirements).find((q) => q.condition === "barrier")?.explanation : tidy(r.outstanding[0]) ?? "Nothing left to confirm."}</p>
              {best && <p className="ticket-best">Best documented option</p>}
            </li>
          );
        })}
      </ol>

      <div className="lm-result" role="status">
        <p><strong>{choice.status === "none" ? "No entrance works for you." : "Check the alternative entrance."}</strong> {choice.summary}</p>
        {choice.primaryProblem && <p className="small muted">The main entrance: {choice.primaryProblem.explanation}</p>}
      </div>
    </div>
  );
}
