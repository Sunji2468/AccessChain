import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { entranceSegmentId, openingObservations, type Condition, type Entrance, type EntranceAssessment, type Observation, type Source } from "@accesschain/core";
import type { MapPoint } from "./JourneyMap";
import { EvidenceItem } from "./EvidenceItem";
import { StatusBadge } from "./StatusBadge";
import { useAri } from "../state/ari";
import { useAssessment } from "../state/assessment";
import { useSettings } from "../state/settings";
import { SYNTHETIC_SOURCE, syntheticClosure } from "../lib/entrances";
import { formatTime } from "../lib/format";

const JourneyMap = lazy(() => import("./JourneyMap"));
const KIND_LABEL: Record<Entrance["kind"], string> = { main: "Main entrance", secondary: "Other entrance", transit: "Transit connection", service: "Service entrance", other: "Other access point" };

type Aspect = { label: string; condition: Condition | null; text: string };

function aspects(ea: EntranceAssessment): Aspect[] {
  const find = (kind: string, seg: "entrance" | "approach") => ea.assessment.segments.find((s) => s.segmentId.endsWith(`.${seg}`))?.requirements.find((r) => r.kind === kind);
  const step = find("step_free", "entrance") ?? find("avoid_stairs", "entrance");
  const open = find("open_at_arrival", "entrance");
  const help = find("independent_entry", "entrance");
  const path = find("step_free", "approach") ?? find("avoid_stairs", "approach");
  const row = (label: string, r: ReturnType<typeof find>, none: string): Aspect => ({ label, condition: r?.condition ?? null, text: r ? "" : none });
  return [
    row("Step-free entry", step, "Not part of your requirements"),
    row("Open when you arrive", open, "Not checked"),
    row("Entering without staff help", help, "Not part of your requirements"),
    row("Path to this entrance", path, "Not checked"),
  ];
}

/** The final approach: which documented entrance you can use, and what is still unknown about it. */
export function EntranceExplorer() {
  const a = useAssessment();
  const { settings } = useSettings();
  const { openPanel } = useAri();
  const view = a.view.status === "ready" ? a.view : null;
  const [mapOpen, setMapOpen] = useState(false);
  const [dark, setDark] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    setMapOpen(window.matchMedia("(min-width: 62rem)").matches);
    const t = document.documentElement.dataset["theme"];
    setDark(t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));
  }, []);

  const ent = view?.entrance ?? null;
  const selected = useMemo(() => {
    if (!ent) return null;
    return ent.choice.ranked.find((r) => r.entranceId === a.selectedEntranceId) ?? ent.choice.ranked.find((r) => r.entranceId === ent.choice.recommendedId) ?? ent.choice.ranked[0] ?? null;
  }, [ent, a.selectedEntranceId]);

  const sources = useMemo(() => {
    const m = new Map<string, Source>();
    if (view) for (const s of [...view.bundle.sources, a.traveler, SYNTHETIC_SOURCE]) m.set(s.id, s);
    return m;
  }, [view, a.traveler]);

  const points = useMemo<MapPoint[]>(() => {
    if (!ent) return [];
    const out: MapPoint[] = [];
    for (const r of ent.choice.ranked) {
      const e = ent.venue.entrances.find((x) => x.id === r.entranceId);
      if (e?.location) out.push({ id: e.id, label: e.name, condition: r.condition, lat: e.location.lat, lon: e.location.lon });
    }
    for (const c of ent.venue.osmCandidates) out.push({ id: `osm-${c.id}`, label: "Unnamed OpenStreetMap entrance (accessibility not documented)", condition: "unverified", lat: c.lat, lon: c.lon, muted: true });
    return out;
  }, [ent]);

  if (!view || !ent || !selected) return null;
  const { venue, choice, arrival } = ent;
  const selectedEntrance = venue.entrances.find((e) => e.id === selected.entranceId)!;
  const entranceObs: Observation[] = [
    ...venue.observations.filter((o) => o.segmentId.startsWith(`ent.${selectedEntrance.id}.`)),
    ...(a.closureFor === selectedEntrance.id ? [syntheticClosure(venue, selectedEntrance.id, view.asOf)] : []),
    ...openingObservations(selectedEntrance, entranceSegmentId(selectedEntrance.id, "entrance"), arrival, view.asOf),
  ];
  const evidenceById = new Map(entranceObs.map((o) => [o.id, o]));
  const refs = selected.assessment.segments.flatMap((s) => s.requirements.flatMap((r) => r.evidence));
  const roleFor = (id: string) => refs.find((r) => r.observationId === id)?.role;
  const recommended = venue.entrances.find((e) => e.id === choice.recommendedId);
  const closureTarget = recommended ?? selectedEntrance;
  const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][arrival.day];

  const select = (id: string) => {
    if (id.startsWith("osm-")) return;
    a.selectEntrance(id);
  };

  return (
    <section id="last-100" className="last100" aria-labelledby="l100-title">
      <p className="eyebrow">The Last 100 Meters</p>
      <h2 id="l100-title">Can you actually get in?</h2>
      <p className="lead-sm">A building can be described as accessible while one of its entrances is not. These are the documented entrances of {venue.label}, each judged on its own evidence.</p>

      <div className="l100-controls">
        <div className="field inline">
          <label htmlFor="arrival">Planned arrival at the entrance</label>
          <input id="arrival" type="time" value={a.arrivalTime} onChange={(e) => a.setArrivalTime(e.target.value || a.arrivalTime)} aria-describedby="arrival-hint" />
        </div>
        <p id="arrival-hint" className="small muted">{dayName}. You choose this time. AccessChain does not predict how long the trip takes.</p>
        <button type="button" className="btn secondary small" aria-pressed={a.closureFor === closureTarget.id} onClick={() => a.toggleClosure(closureTarget.id)}>
          {a.closureFor === closureTarget.id ? "Remove the illustrative closure" : `Try an illustrative closure of the ${closureTarget.name}`}
        </button>
      </div>
      {a.closureFor && <p className="small tag synthetic" role="note">Illustrative scenario: the closure notice is invented to show how a closure changes the result.</p>}

      <div className="l100-summary" data-condition={choice.status === "supported" ? "supported" : choice.status === "none" ? "barrier" : "unverified"}>
        <StatusBadge condition={choice.status === "supported" ? "supported" : choice.status === "none" ? "barrier" : "unverified"} label={choice.status === "supported" ? "An entrance has current support" : choice.status === "none" ? "Every documented entrance has a barrier" : "Alternative entrance to check"} />
        <p>{choice.summary}</p>
        {choice.primaryProblem && (
          <p className="small"><strong>Why the main entrance does not work for you:</strong> {choice.primaryProblem.explanation}</p>
        )}
      </div>

      <div className="l100-grid">
        <div>
          <ol className="entrance-list" aria-label="Documented entrances">
            {choice.ranked.map((r) => {
              const e = venue.entrances.find((x) => x.id === r.entranceId)!;
              const isSel = r.entranceId === selected.entranceId;
              return (
                <li key={r.entranceId} data-selected={isSel} data-condition={r.condition}>
                  <button type="button" className="entrance-btn" aria-pressed={isSel} aria-controls="entrance-detail" onClick={() => select(r.entranceId)}>
                    <span className="stop-head">
                      <span className="stop-title">{e.name}</span>
                      <StatusBadge condition={r.condition} />
                    </span>
                    <span className="tag">{KIND_LABEL[e.kind]}{r.entranceId === choice.recommendedId ? " · best documented option" : ""}</span>
                    <span className="small muted">{e.openingWindows?.length ? (e.hoursCoverage === "complete" ? "Hours documented." : "Only some hours documented.") : "No hours documented."}</span>
                    {r.excluded && <span className="tag">Not recommended: you chose to avoid this kind of entrance</span>}
                    <span className="aspects">
                      {aspects(r).map((x) => (
                        <span key={x.label} className="aspect"><span className="aspect-label">{x.label}</span>{x.condition ? <StatusBadge condition={x.condition} /> : <span className="small muted">{x.text}</span>}</span>
                      ))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {settings.map === "on" && (
          <div className="l100-map">
            <button type="button" className="btn secondary small map-toggle" aria-expanded={mapOpen} onClick={() => setMapOpen((v) => !v)}>{mapOpen ? "Hide entrance map" : "Show entrance map"}</button>
            {mapOpen && (failed ? <p className="notice small">The map could not load ({failed}). Everything on it is in the list.</p> : (
              <Suspense fallback={<p role="status">Loading map…</p>}>
                <JourneyMap points={points} selectedId={selected.entranceId} onSelect={select} dark={dark} onFail={setFailed} />
              </Suspense>
            ))}
            <p className="small muted">
              {points.filter((p) => !p.muted).length === 0 ? "No source gives coordinates for these entrances, so none are placed." : `Placed: ${points.filter((p) => !p.muted).map((p) => p.label).join(", ")}.`}
              {" "}Dashed gray markers are OpenStreetMap entrance nodes with no name and no accessibility information. They are not matched to the entrances listed here. No path is drawn between points.
            </p>
          </div>
        )}
      </div>

      <div id="entrance-detail" className="entrance-detail" aria-live="polite">
        <h3>{selectedEntrance.name}</h3>
        <p className="small muted">
          {KIND_LABEL[selectedEntrance.kind]}{selectedEntrance.levelOrFloor ? ` · ${selectedEntrance.levelOrFloor}` : ""}.{" "}
          {selectedEntrance.location ? `Located from ${sources.get(selectedEntrance.location.sourceId)?.name ?? "a source"}.` : "No source gives a location for this entrance."}
        </p>
        {selectedEntrance.description && <p>{selectedEntrance.description}</p>}
        <div className="known-grid">
          <section aria-label="What the sources say">
            <h4>Documented</h4>
            <ul className="small">
              {selectedEntrance.openingWindows?.length ? <li>Hours: {selectedEntrance.hoursCoverage === "complete" ? "complete hours documented" : "only some times documented"}. {selected.opening.explanation}</li> : <li>Hours: none documented.</li>}
              {selectedEntrance.connections?.transit?.length ? <li>Connects to: {selectedEntrance.connections.transit.join(", ")}.</li> : null}
              {venue.notes.map((n) => <li key={n}>{n}</li>)}
            </ul>
          </section>
          <section aria-label="What is still unknown">
            <h4>Still to confirm</h4>
            {selected.outstanding.length === 0 ? <p className="small muted">Nothing is left open for your requirements.</p> : <ul className="small">{selected.outstanding.map((o) => <li key={o}>{o.replace(/^[a-z_ ]+: /, (m) => m.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()))}</li>)}</ul>}
          </section>
        </div>
        <details className="src-details">
          <summary>Source details ({entranceObs.length})</summary>
          {entranceObs.length === 0 && <p className="small muted">No source describes this entrance, so nothing is recorded as known.</p>}
          {[...evidenceById.values()].map((o) => <EvidenceItem key={o.id} observation={o} source={sources.get(o.sourceId)} role={roleFor(o.id)} asOf={view.asOf} />)}
          <p className="small muted">Last read {formatTime(ent.entrances.capturedAt)}. Reasons are computed by the deterministic engine, not by a language model.</p>
        </details>
        <div className="btn-row">
          <Link className="btn small" to={`/entrances/${venue.venueId}/${selectedEntrance.id}`}>Open the entrance page</Link>
          <button type="button" className="btn secondary small" onClick={() => openPanel(`the ${selectedEntrance.name} (${selected.condition})`)}>Ask Ari about this entrance</button>
        </div>
      </div>
    </section>
  );
}
