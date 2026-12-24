import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CONDITION_LABEL, type Condition, type Observation, type Source } from "@accesschain/core";
import { EvidenceItem } from "../components/EvidenceItem";
import { StatusBadge } from "../components/StatusBadge";
import { REQUIREMENT_LABEL, formatTime } from "../lib/format";
import { useAssessment } from "../state/assessment";

type Filter = "all" | "barrier" | "conflicting" | "uncertain";

export default function Evidence() {
  const a = useAssessment();
  const [filter, setFilter] = useState<Filter>("all");
  const ready = a.view.status === "ready" ? a.view : null;

  const lookup = useMemo(() => {
    const m = new Map<string, Observation>();
    if (ready) {
      for (const o of ready.entry.observations) m.set(o.id, o);
      for (const o of a.liveObservations) m.set(o.id, o);
    }
    return m;
  }, [ready, a.liveObservations]);
  const sources = useMemo(() => new Map<string, Source>(ready ? [...ready.bundle.sources, a.traveler].map((s) => [s.id, s]) : []), [ready, a.traveler]);

  if (!ready) {
    return (
      <div className="wrap section">
        <h1>Evidence Explorer</h1>
        <p>There is no assessed journey to show. <Link to="/plan">Plan a journey</Link> first.</p>
      </div>
    );
  }
  const { assessment, entry } = ready;
  const keep = (c: Condition) => filter === "all" || (filter === "barrier" && c === "barrier") || (filter === "conflicting" && c === "conflicting") || (filter === "uncertain" && !["supported", "barrier", "conflicting"].includes(c));
  const usedSourceIds = new Set<string>();
  assessment.segments.forEach((s) => s.requirements.forEach((r) => r.evidence.forEach((e) => { const o = lookup.get(e.observationId); if (o) usedSourceIds.add(o.sourceId); })));

  const counts = {
    known: assessment.segments.flatMap((s) => s.requirements).filter((r) => r.condition === "supported" || r.condition === "barrier").length,
    uncertain: assessment.segments.flatMap((s) => s.requirements).filter((r) => !["supported", "barrier"].includes(r.condition)).length,
  };

  return (
    <div className="wrap section">
      <p className="eyebrow"><Link to="/journey/current">Assessment</Link> / Evidence</p>
      <h1>Evidence Explorer</h1>
      <p className="lead">Every condition on {entry.label}, with the source, the time it was read, and why it counted.</p>
      <div className="two-col known-top">
        <section aria-labelledby="known-title"><h2 id="known-title">What is known</h2><p>{counts.known} requirement checks have a clear answer: a source states support or reports a barrier.</p></section>
        <section aria-labelledby="unk-title"><h2 id="unk-title">What is uncertain</h2><p>{counts.uncertain} requirement checks are unverified, out of date, unavailable or in conflict. These need confirming with the operator or venue.</p></section>
      </div>

      <div className="view-switch" role="group" aria-label="Filter evidence">
        {([["all", "Everything"], ["barrier", "Barriers"], ["conflicting", "Conflicts"], ["uncertain", "Uncertain"]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>
        ))}
      </div>

      {assessment.segments.map((s) => {
        const reqs = s.requirements.filter((r) => keep(r.condition));
        if (reqs.length === 0) return null;
        return (
          <section key={s.segmentId} className="ev-segment" aria-labelledby={`ev-${s.segmentId}`}>
            <h2 id={`ev-${s.segmentId}`}>{s.label}{s.direction === "return" ? " (return)" : ""}</h2>
            {reqs.map((r) => (
              <div key={r.requirementId} className="req-block">
                <div className="stop-head"><h3>{REQUIREMENT_LABEL[r.kind]}</h3><StatusBadge condition={r.condition} /></div>
                <p>{r.explanation}</p>
                {r.condition === "conflicting" ? (
                  <div className="conflict" role="group" aria-label="Conflicting sources side by side">
                    {(["supported", "barrier"] as const).map((f) => (
                      <div key={f}>
                        <h4>{f === "supported" ? "Says it is available" : "Reports a barrier"}</h4>
                        {r.evidence.filter((e) => lookup.get(e.observationId)?.finding === f).map((e) => { const o = lookup.get(e.observationId)!; return <EvidenceItem key={o.id} observation={o} source={sources.get(o.sourceId)} role={e.role} asOf={assessment.assessedAt} />; })}
                      </div>
                    ))}
                  </div>
                ) : (
                  r.evidence.map((e) => { const o = lookup.get(e.observationId); return o ? <EvidenceItem key={e.observationId} observation={o} source={sources.get(o.sourceId)} role={e.role} asOf={assessment.assessedAt} /> : null; })
                )}
                <p className="small muted">Reason code: <code>{r.reasonCode}</code></p>
              </div>
            ))}
          </section>
        );
      })}

      <section aria-labelledby="src-title">
        <h2 id="src-title">Sources used</h2>
        <ul className="plain">
          {[...usedSourceIds].map((id) => { const s = sources.get(id); return s ? <li key={id}><a href={s.url}>{s.name}</a> <span className="small muted">({s.authority.replace("_", " ")}){s.license ? `, ${s.license}` : ""}</span>{s.attribution && <div className="small muted">{s.attribution}</div>}</li> : null; })}
        </ul>
        <p className="small muted">Assessed {formatTime(assessment.assessedAt)}. {assessment.disclaimer}</p>
      </section>
    </div>
  );
}
