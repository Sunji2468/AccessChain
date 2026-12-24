import { lazy, Suspense, Component, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CONDITION_LABEL, JOURNEY_LABEL, type Condition, type Observation, type Source } from "@accesschain/core";
import { AriCompanion } from "../components/AriCompanion";
import { EntranceExplorer } from "../components/EntranceExplorer";
import { SaveJourney } from "../components/SaveJourney";
import { SegmentDetail } from "../components/SegmentDetail";
import { StatusBadge } from "../components/StatusBadge";
import type { MapPoint } from "../components/JourneyMap";
import { REQUIREMENT_LABEL, formatTime } from "../lib/format";
import { useAri } from "../state/ari";
import { useAssessment } from "../state/assessment";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";
import { useSettings } from "../state/settings";
import type { AriState } from "../components/Ari";

const JourneyMap = lazy(() => import("../components/JourneyMap"));

class MapBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const ARI_FOR: Record<Condition, AriState> = { supported: "success", barrier: "barrier", unverified: "uncertain", conflicting: "uncertain", outdated: "uncertain", unavailable: "uncertain" };
const ARI_SAY: Record<Condition, string> = {
  supported: "Every part has current supporting evidence. Conditions change, so recheck before you go.",
  barrier: "I found a known barrier. Open the marked part to see exactly why, then look at the alternatives.",
  unverified: "Some parts have no usable evidence yet. I would confirm those with the operator.",
  conflicting: "Two sources disagree. I show both and choose neither.",
  outdated: "Some evidence is out of date. Recheck to refresh it.",
  unavailable: "A source could not be retrieved. I have not filled the gap with a guess.",
};

export default function Journey() {
  const a = useAssessment();
  const coverage = useCoverage();
  const { draft } = usePlanner();
  const { settings } = useSettings();
  const { setPageState } = useAri();
  const [view, setView] = useState<"list" | "map">("list");
  const [mapFailed, setMapFailed] = useState<string | null>(null);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const read = () => {
      const t = document.documentElement.dataset["theme"];
      setDark(t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);

  const ready = a.view.status === "ready" ? a.view : null;
  useEffect(() => {
    if (ready) setPageState(a.rechecking ? "checking" : ARI_FOR[ready.assessment.condition]);
    return () => setPageState(null);
  }, [ready, a.rechecking, setPageState]);

  const observations = useMemo(() => {
    const m = new Map<string, Observation>();
    if (ready) {
      for (const o of ready.entry.observations) m.set(o.id, o);
      for (const alt of ready.alternatives) for (const o of alt.observations) m.set(o.id, o);
    }
    return m;
  }, [ready]);
  const liveObs = a.liveObservations;
  const allObs = useMemo(() => {
    const m = new Map(observations);
    for (const o of liveObs) m.set(o.id, o);
    return m;
  }, [observations, liveObs]);
  const sources = useMemo(() => new Map<string, Source>((ready ? [...ready.bundle.sources, a.traveler] : []).map((s) => [s.id, s])), [ready, a.traveler]);

  const points = useMemo<MapPoint[]>(() => {
    if (!ready) return [];
    const byId = new Map(ready.assessment.segments.map((s) => [s.segmentId, s]));
    const seen = new Set<string>();
    const out: MapPoint[] = [];
    for (const seg of ready.entry.journey.segments as Array<{ id: string; coordinates?: { lat: number; lon: number }; direction?: string }>) {
      const sa = byId.get(seg.id);
      if (!sa || !seg.coordinates || seg.direction === "return") continue;
      const key = `${seg.coordinates.lat},${seg.coordinates.lon}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ id: seg.id, label: sa.label, condition: sa.condition, lat: seg.coordinates.lat, lon: seg.coordinates.lon });
    }
    return out;
  }, [ready]);

  const select = useCallback(
    (id: string) => {
      a.select(id);
      setView("list");
      requestAnimationFrame(() => document.getElementById(`stop-${id}`)?.scrollIntoView({ block: "nearest", behavior: "auto" }));
    },
    [a],
  );

  if (a.view.status === "loading") return <div className="wrap section"><p role="status">Loading the saved evidence…</p></div>;
  if (a.view.status === "error") return <div className="wrap section"><h1>Evidence could not be loaded</h1><p role="alert">{a.view.message}. Nothing can be assessed without it, and no substitute was used.</p><Link className="btn secondary" to="/plan">Back to the form</Link></div>;
  if (a.view.status === "unsupported") {
    return (
      <div className="wrap section">
        <p className="eyebrow">Your journey</p>
        <h1>This journey cannot be assessed yet</h1>
        <p>{a.view.reason}</p>
        <p className="muted">{coverage.status === "ready" ? coverage.coverage.coverage : ""}</p>
        <Link className="btn" to="/plan">Back to the form</Link>
      </div>
    );
  }

  const { assessment, entry, comparison, alternatives, bundle, mode, asOf } = a.view;
  const originLabel = coverage.status === "ready" ? coverage.coverage.locations.find((l) => l.id === entry.originId)?.label : entry.originId;
  const destLabel = coverage.status === "ready" ? coverage.coverage.locations.find((l) => l.id === entry.destinationId)?.label : entry.destinationId;
  const barriers = assessment.segments.filter((s) => s.essential && s.condition === "barrier");
  const outstanding = assessment.recheck.length;
  const outbound = assessment.segments.filter((s) => s.direction === "outbound");
  const returns = assessment.segments.filter((s) => s.direction === "return");
  const needLabels = draft.requirements.filter((r) => r.included && r.level === "essential").map((r) => REQUIREMENT_LABEL[r.kind]).join(", ");
  const recheckFor = (id: string) => assessment.recheck.filter((r) => r.segmentId === id).map((r) => r.action).filter((v, i, arr) => arr.indexOf(v) === i);
  const mapOn = settings.map === "on";

  const renderSegment = (s: (typeof assessment.segments)[number]) => {
    const selected = a.selectedId === s.segmentId;
    const notNeeded = s.reasonCode === "NO_ESSENTIAL_REQUIREMENT_APPLIES";
    const meta = entry.segmentMeta[s.segmentId];
    return (
      <li key={s.segmentId} id={`stop-${s.segmentId}`} className="route-stop" data-condition={notNeeded ? undefined : s.condition} data-selected={selected}>
        <span className="dot" aria-hidden="true" />
        <div className="stop-body">
          <button type="button" className="stop-btn" aria-expanded={selected} aria-controls={`detail-${s.segmentId}`} onClick={() => a.select(selected ? "" : s.segmentId)}>
            <span className="stop-head">
              <span className="stop-title">{s.label}</span>
              {notNeeded ? <span className="tag">Not needed for your requirements</span> : <StatusBadge condition={s.condition} />}
            </span>
            <span className="small muted stop-sum">
              {notNeeded ? "None of your requirements apply here." : s.explanation}
              {meta?.scheduledMinutes !== undefined ? ` About ${meta.scheduledMinutes} min in the vehicle (scheduled).` : ""}
            </span>
          </button>
          {selected && (
            <SegmentDetail segment={s} assessment={assessment} entry={entry} observations={allObs} sources={sources} recheckActions={recheckFor(s.segmentId)} selfAttested={a.selfAttested} onSelfAttest={a.setSelfAttested} />
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="wrap results">
      <header className="results-head">
        <p className="eyebrow"><Link to="/plan">Plan a journey</Link> / Assessment</p>
        <h1>{originLabel} to {destLabel}</h1>
        <p className="muted">
          Leaves {draft.departAt ? formatTime(draft.departAt) : "at a time you have not set"}{draft.returnAt ? `, returns ${formatTime(draft.returnAt)}` : ", no return requested"}. Essential needs: {needLabels || "none"}.
        </p>

        <div className="summary" data-condition={assessment.condition}>
          <div className="summary-main">
            <StatusBadge condition={assessment.condition} label={JOURNEY_LABEL[assessment.condition]} />
            <p className="summary-text">{assessment.explanation.replace(`${JOURNEY_LABEL[assessment.condition]}. `, "")}</p>
            <p className="small muted">{assessment.disclaimer}</p>
          </div>
          <dl className="counts">
            <div><dt>Known barriers</dt><dd>{barriers.length}</dd></div>
            <div><dt>To confirm</dt><dd>{outstanding}</dd></div>
            <div><dt>Parts assessed</dt><dd>{assessment.segments.length}</dd></div>
          </dl>
        </div>

        <div className="provenance-row">
          <p className="small">
            <span className={`tag ${mode === "saved" ? "" : ""}`}>{mode === "saved" ? "Saved snapshot" : "Rechecked live"}</span>{" "}
            {mode === "saved"
              ? `Evidence as of ${formatTime(asOf)}. This is not live data.`
              : `Equipment status read live at ${formatTime(asOf)}. Other evidence is still the saved snapshot from ${formatTime(bundle.capturedAt)}.`}
          </p>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => void a.recheck()} disabled={a.rechecking}>{a.rechecking ? "Checking the MTA outage feed…" : "Recheck equipment status now"}</button>
            <Link className="btn secondary" to="/journey/current/evidence">Open the Evidence Explorer</Link>
          </div>
          <p className="small muted">Rechecking reads the MTA outage feed from your browser. It works while this page is open. Nothing is monitored in the background.</p>
        </div>
        <SaveJourney label={`${originLabel} to ${destLabel}`} observations={allObs} sources={sources} />
        <p className="visually-hidden" role="status">{a.announcement}</p>
        {a.lastDiff && a.lastDiff.changes.length > 0 && (
          <div className="notice" role="note">
            <strong>Changed since the last assessment:</strong>
            <ul className="small">{a.lastDiff.changes.map((c) => <li key={c.segmentId}>{c.label}: {CONDITION_LABEL[c.from]} → {CONDITION_LABEL[c.to]}. {c.explanation}</li>)}</ul>
          </div>
        )}
        <AriCompanion context={`the assessment of ${originLabel} to ${destLabel}`} message={a.rechecking ? "Reading the outage feed now." : ARI_SAY[assessment.condition]} base={ARI_FOR[assessment.condition]} size={92} compact />
      </header>

      {mapOn && (
        <div className="view-switch" role="group" aria-label="Show list or map">
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>Map</button>
        </div>
      )}

      <div className="results-grid" data-view={view}>
        <section className="timeline-pane" aria-labelledby="timeline-title">
          <h2 id="timeline-title">Journey, part by part</h2>
          <ol className="route-list" aria-label="Outbound journey">{outbound.map(renderSegment)}</ol>
          {returns.length > 0 && (
            <>
              <h3>Return trip</h3>
              <ol className="route-list" aria-label="Return journey">{returns.map(renderSegment)}</ol>
            </>
          )}
          {!draft.returnAt && <p className="small muted">No return was requested, so the way back is not assessed. Add a return time to include it.</p>}
        </section>

        {mapOn && (
          <section className="map-pane" aria-labelledby="map-title">
            <h2 id="map-title" className="visually-hidden">Map</h2>
            {mapFailed ? (
              <MapFallback reason={`The map could not load (${mapFailed}).`} />
            ) : (
              <MapBoundary fallback={<MapFallback reason="The map could not be drawn on this device." />}>
                <Suspense fallback={<p role="status" className="map-loading">Loading map…</p>}>
                  <JourneyMap points={points} selectedId={a.selectedId} onSelect={select} dark={dark} onFail={setMapFailed} />
                </Suspense>
              </MapBoundary>
            )}
            <p className="small muted">Markers show station and venue locations from the MTA station data and OpenStreetMap. No route line is drawn because no routing provider is connected. Tiles: <a href="https://openfreemap.org">OpenFreeMap</a>, data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors.</p>
          </section>
        )}
      </div>

      <EntranceExplorer />

      <section id="alternatives" className="section-tight" aria-labelledby="alt-title">
        <h2 id="alt-title">{barriers.length > 0 ? "Where the barrier is, and what else you could try" : "Other ways to make this trip"}</h2>
        {barriers.length > 0 && (
          <ul className="barrier-list">
            {barriers.map((s) => (
              <li key={s.segmentId}>
                <h3>{s.label}</h3>
                <p>{s.explanation}</p>
                <p className="small muted">This matters because you marked {s.requirements.filter((r) => r.condition === "barrier").map((r) => (REQUIREMENT_LABEL[r.kind] ?? r.kind).toLowerCase()).join(" and ")} as essential.</p>
              </li>
            ))}
          </ul>
        )}
        {alternatives.length === 0 ? (
          <p>No alternative is recorded for this journey. {barriers.length > 0 ? "Contact the operator for other ways to reach the destination." : ""}</p>
        ) : (
          <>
            <p className="small muted">Each option is assessed on its own evidence. Taking away one barrier does not make an option accessible.</p>
            <div className="table-wrap">
              <table>
                <caption className="visually-hidden">Journey options compared</caption>
                <thead>
                  <tr><th scope="col">Option</th><th scope="col">Overall</th><th scope="col">Transfers</th><th scope="col">Known barriers</th><th scope="col">To confirm</th><th scope="col">Trade-off</th></tr>
                </thead>
                <tbody>
                  {comparison.map((c) => (
                    <tr key={c.journeyId}>
                      <th scope="row">{c.label}{c.journeyId === entry.id ? " (your journey)" : ""}</th>
                      <td><StatusBadge condition={c.assessment.condition} /></td>
                      <td>{c.metrics.transfers ?? "Not recorded"}</td>
                      <td>{c.metrics.barrierCount}</td>
                      <td>{c.metrics.outstandingCount}</td>
                      <td>{c.tradeoff}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {alternatives.map((alt) => {
              const result = comparison.find((c) => c.journeyId === alt.id);
              if (!result) return null;
              return (
                <details key={alt.id} className="alt-details">
                  <summary>{alt.label}: every part, assessed separately</summary>
                  {alt.notes.map((n) => <p key={n} className="small">{n}</p>)}
                  <ul className="plain">
                    {result.assessment.segments.map((s) => (
                      <li key={s.segmentId}>{s.reasonCode === "NO_ESSENTIAL_REQUIREMENT_APPLIES" ? <span className="tag">Not needed for your requirements</span> : <StatusBadge condition={s.condition} />} <strong>{s.label}.</strong> <span className="small muted">{s.reasonCode === "NO_ESSENTIAL_REQUIREMENT_APPLIES" ? "None of your requirements apply here." : s.explanation}</span></li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </>
        )}
      </section>

      <section className="section-tight" aria-labelledby="behind-title">
        <details className="behind">
          <summary id="behind-title">Behind your journey</summary>
          <p className="small">How this assessment was produced, from recorded events only.</p>
          <ul className="small">
            <li>Evidence snapshot: {formatTime(bundle.capturedAt)}. MTA feeds read {formatTime(bundle.feedsCapturedAt)}. Venue pages read by hand at the times shown on each item.</li>
            <li>Condition rules: deterministic engine {assessment.engineVersion}. A language model never sets a condition.</li>
            <li>Evidence used: {Object.entries(assessment.provenance).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${k}`).join(", ") || "none"}.</li>
            {a.events.map((e, i) => <li key={`${e.at}-${i}`}>{formatTime(e.at)}: {e.label}. {e.status === "ok" ? "Succeeded." : "Failed."} {e.detail}</li>)}
          </ul>
          <p className="small muted">{bundle.gtfsFacts.hasWheelchairBoarding ? "" : "The MTA subway GTFS feed publishes no wheelchair_boarding or wheelchair_accessible fields, so boarding and vehicle access are shown as unavailable rather than assumed."}</p>
        </details>
      </section>
    </div>
  );
}

function MapFallback({ reason }: { reason: string }) {
  return (
    <div className="notice" role="note">
      <p>{reason} Everything on the map is in the list.</p>
    </div>
  );
}
