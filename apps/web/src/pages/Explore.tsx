import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import type { EntranceChoice } from "@accesschain/core";
import { IconList, IconSearch } from "../components/icons";
import type { MapPoint } from "../components/JourneyMap";
import { VenueSheet } from "../components/VenueSheet";
import { VenueStatusBadge } from "../components/VenueStatusBadge";
import { REQUIREMENT_LABEL } from "../lib/format";
import { requirementsFromDraft, travelerSource } from "../lib/assess";
import { arrivalFrom, entranceChoice } from "../lib/entrances";
import { VENUE_STATUS_CONDITION, VENUE_STATUS_LABEL, venueStatus, type VenueStatus } from "../lib/venueStatus";
import { useCoverage } from "../state/coverage";
import { useFixtures } from "../state/fixtures";
import { usePlanner } from "../state/planner";
import { useSettings } from "../state/settings";

const JourneyMap = lazy(() => import("../components/JourneyMap"));

export interface VenueSummary {
  venueId: string;
  label: string;
  status: VenueStatus;
  choice: EntranceChoice;
  center: { lat: number; lon: number } | null;
  sourceCount: number;
}

const FILTERS: Array<{ key: "all" | VenueStatus; label: string }> = [
  { key: "all", label: "All places" },
  { key: "supported", label: "Entrance with evidence" },
  { key: "check", label: "Check an alternative" },
  { key: "unknown", label: "Not enough documented" },
  { key: "barrier", label: "Barrier everywhere" },
];
const CAUTION = "M12 4L3 20h18z M12 10v4.5 M12 17.6h.01";

export default function Explore() {
  const coverage = useCoverage();
  const fixtures = useFixtures();
  const { draft, setDraft } = usePlanner();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [filter, setFilter] = useState<"all" | VenueStatus>("all");
  const [view, setView] = useState<"map" | "list">("map");
  const [sheet, setSheet] = useState<"peek" | "half" | "full">("half");
  const [arrivalTime, setArrivalTime] = useState("11:00");
  const [entranceId, setEntranceId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [startId, setStartId] = useState(draft.originId);
  const [mapFailed, setMapFailed] = useState<string | null>(null);
  const [dark, setDark] = useState(false);
  const [showOsm, setShowOsm] = useState(false);
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 62rem)").matches);
  const selectedVenueId = params.get("venue");

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 62rem)");
    const on = () => setDesktop(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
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

  const venues = useMemo<VenueSummary[]>(() => {
    if (fixtures.status !== "ready") return [];
    const { bundle, entrances } = fixtures;
    const arrival = arrivalFrom(draft, arrivalTime);
    const reqs = requirementsFromDraft(draft);
    return Object.values(entrances.venues).map((v) => {
      const choice = entranceChoice(v, [...bundle.sources, travelerSource()], reqs, arrival, bundle.capturedAt, [], draft.avoidEntranceKinds);
      return { venueId: v.venueId, label: v.label, status: venueStatus(choice), choice, center: v.record.venue.center ?? null, sourceCount: v.record.sources.length };
    });
  }, [fixtures, draft, arrivalTime]);

  if (coverage.status === "loading" || fixtures.status === "loading") return <div className="wrap section"><p role="status">Loading places…</p></div>;
  if (coverage.status === "error" || fixtures.status === "error") {
    const message = coverage.status === "error" ? coverage.message : fixtures.status === "error" ? fixtures.message : "";
    return (
      <div className="wrap section">
        <h1>Explore places</h1>
        <p role="alert">The places could not be loaded ({message}). Nothing is shown rather than something invented.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  }
  const cov = coverage.coverage;
  const starts = cov.locations.filter((l) => l.role === "start");
  const counts = { venues: venues.length, starts: starts.length, journeys: cov.journeys.length };

  const q = query.trim().toLowerCase();
  const shown = venues.filter((v) => (filter === "all" || v.status === filter) && (!q || v.label.toLowerCase().includes(q) || cov.locations.some((l) => l.id === v.venueId && l.aliases.some((a) => a.includes(q)))));
  const selected = venues.find((v) => v.venueId === selectedVenueId) ?? null;
  const needs = draft.requirements.filter((r) => r.included);
  const startsFor = (venueId: string) => cov.journeys.filter((j) => j.destinationId === venueId).map((j) => ({ id: j.originId, label: cov.locations.find((l) => l.id === j.originId)?.label ?? j.originId }));

  const select = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set("venue", id);
    else next.delete("venue");
    setParams(next, { replace: true });
    setEntranceId(null);
    setSheet("half");
  };

  const points: MapPoint[] = shown
    .filter((v) => v.center)
    .map((v) => ({ id: v.venueId, label: `${v.label}: ${VENUE_STATUS_LABEL[v.status]}`, condition: VENUE_STATUS_CONDITION[v.status], lat: v.center!.lat, lon: v.center!.lon, ...(v.status === "check" ? { shape: CAUTION } : {}) }));
  if (selected && fixtures.status === "ready") {
    const data = fixtures.entrances.venues[selected.venueId]!;
    // When entrances can be placed, they stand in for the venue marker so the two never overlap.
    const own = points.findIndex((p) => p.id === selected.venueId);
    if (own >= 0 && data.entrances.some((e) => e.location)) points.splice(own, 1);
    for (const r of selected.choice.ranked) {
      const e = data.entrances.find((x) => x.id === r.entranceId);
      if (e?.location) points.push({ id: `${selected.venueId}:${e.id}`, label: e.name, condition: r.condition, lat: e.location.lat, lon: e.location.lon });
    }
    if (showOsm) for (const c of data.osmCandidates) points.push({ id: `osm-${c.id}`, label: "Unnamed OpenStreetMap entrance (accessibility not documented)", condition: "unverified", lat: c.lat, lon: c.lon, muted: true });
  }

  const onMapSelect = (id: string) => {
    if (id.startsWith("osm-")) return;
    if (id.includes(":")) {
      setEntranceId(id.split(":")[1]!);
      setSheet("half");
    } else select(id);
  };
  const planHere = (originId?: string) => {
    if (selected) setDraft({ destinationId: selected.venueId, destinationText: "", ...(originId ? { originId, originText: "" } : startId ? { originId: startId, originText: "" } : {}) });
    navigate("/plan");
  };

  const showMap = settings.map === "on";
  // Keep markers clear of the information sheet when the map fits itself to them.
  const padding = selected
    ? desktop
      ? { top: 56, right: 56, bottom: 56, left: 440 }
      : { top: 56, right: 40, bottom: sheet === "peek" ? 150 : sheet === "half" ? 330 : 520, left: 40 }
    : { top: 56, right: 56, bottom: 56, left: 56 };
  const mapSelectedId = entranceId && selected ? `${selected.venueId}:${entranceId}` : selected?.venueId ?? null;

  return (
    <div className="explore" data-view={view} data-sheet={sheet}>
      <section className="explore-panel" aria-labelledby="explore-title">
        <p className="hand" aria-hidden="true">find your way in</p>
        <h1 id="explore-title">Explore places</h1>
        <p className="small muted" id="coverage-note">
          Covers {counts.venues} places in {cov.cityName}, with saved evidence for {counts.journeys} journeys from {counts.starts} start areas. Nothing outside that is assessed.
        </p>

        <form className="explore-search" role="search" aria-label="Find a place" onSubmit={(e) => e.preventDefault()}>
          <div className="field">
            <label htmlFor="ex-q">Search places</label>
            <div className="input-icon"><IconSearch aria-hidden="true" /><input id="ex-q" type="text" list="ex-list" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Museum or garden" autoComplete="off" /></div>
            <datalist id="ex-list">{venues.map((v) => <option key={v.venueId} value={v.label} />)}</datalist>
          </div>
        </form>

        <details className="explore-more" open={desktop}>
          <summary>Start, arrival, needs and filters</summary>
          <div className="field-row">
          <div className="field">
            <label htmlFor="ex-start">Starting from</label>
            <select id="ex-start" value={startId} onChange={(e) => setStartId(e.target.value)}>
              <option value="">Not chosen</option>
              {starts.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ex-arrive">Planned arrival</label>
            <input id="ex-arrive" type="time" value={arrivalTime} onChange={(e) => setArrivalTime(e.target.value || arrivalTime)} />
          </div>
        </div>
        <div className="needs-line">
          <p className="small">
            <strong>Checked against:</strong>{" "}
            {needs.length === 0 ? "no needs chosen yet, so entrances are not judged against anything." : needs.map((n) => `${REQUIREMENT_LABEL[n.kind]} (${n.level === "essential" ? "essential" : "preference"})`).join(", ")}{" "}
            <Link to="/preferences">Change needs</Link>
          </p>
        </div>

        <div className="chip-filters" role="group" aria-label="Filter places">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>

        </details>

        <div className="view-switch map-list-switch" role="group" aria-label="Show map or list">
          <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>Map</button>
          <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}><IconList aria-hidden="true" width={18} height={18} /> List</button>
        </div>

        <h2 className="visually-hidden">Places</h2>
        {shown.length === 0 ? (
          <div className="empty">
            <p><strong>No place matches.</strong> {filter !== "all" ? "Try another filter." : `AccessChain only assesses the ${counts.venues} places it has evidence for.`}</p>
            <div className="btn-row">
              {filter !== "all" && <button type="button" className="btn secondary small" onClick={() => setFilter("all")}>Show all places</button>}
              {q && <button type="button" className="btn secondary small" onClick={() => setQuery("")}>Clear search</button>}
            </div>
          </div>
        ) : (
          <ul className="venue-list" aria-label="Places, text list">
            {shown.map((v) => (
              <li key={v.venueId} data-selected={selected?.venueId === v.venueId}>
                <button type="button" className="venue-card" aria-pressed={selected?.venueId === v.venueId} onClick={() => select(selected?.venueId === v.venueId ? null : v.venueId)}>
                  <span className="venue-name">{v.label}</span>
                  <VenueStatusBadge status={v.status} />
                </button>
                {view === "list" && selected?.venueId === v.venueId && fixtures.status === "ready" && (
                  <div className="venue-inline">
                    <VenueSheet venue={v} starts={startsFor(v.venueId)} onPlan={() => planHere()} onPlanFrom={(id) => planHere(id)} capturedAt={fixtures.bundle.capturedAt} selectedEntranceId={entranceId} onSelectEntrance={setEntranceId} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="small muted">Demonstration journeys: <Link to="/plan">Start from a sample on the planner</Link>.</p>
      </section>

      <section className="explore-map" aria-label="Map" hidden={view === "list"}>
        {showMap && !mapFailed ? (
          <Suspense fallback={<p role="status" className="map-loading">Loading map…</p>}>
            <JourneyMap points={points} selectedId={mapSelectedId} onSelect={onMapSelect} dark={dark} onFail={setMapFailed} zoomOnSelect={Boolean(entranceId)} className="map-fill" padding={padding} />
          </Suspense>
        ) : (
          <div className="notice map-off" role="note"><p>{showMap ? `The map could not load (${mapFailed}).` : "The map is turned off in Settings."} The list has everything the map shows.</p></div>
        )}
        {selected && fixtures.status === "ready" && (
          <aside className="venue-sheet" data-state={sheet} aria-labelledby="sheet-title">
            <div className="sheet-bar">
              <h2 id="sheet-title">{selected.label}</h2>
              <div className="sheet-actions">
                <button type="button" className="icon-btn" aria-label={sheet === "full" ? "Make the details smaller" : "Show more details"} aria-expanded={sheet === "full"} onClick={() => setSheet(sheet === "full" ? "half" : "full")}>
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={sheet === "full" ? "M6 9l6 6 6-6" : "M6 15l6-6 6 6"} /></svg>
                </button>
                <button type="button" className="icon-btn" aria-label={sheet === "peek" ? "Show details" : "Minimize details"} onClick={() => setSheet(sheet === "peek" ? "half" : "peek")}>
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 18h12" /></svg>
                </button>
                <button type="button" className="icon-btn" aria-label="Close details" onClick={() => select(null)}>
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </div>
            </div>
            {sheet !== "peek" && <VenueSheet venue={selected} starts={startsFor(selected.venueId)} onPlan={() => planHere()} onPlanFrom={(id) => planHere(id)} capturedAt={fixtures.bundle.capturedAt} selectedEntranceId={entranceId} onSelectEntrance={setEntranceId} showOsm={showOsm} onShowOsm={setShowOsm} />}
            {sheet === "peek" && <div className="peek"><VenueStatusBadge status={selected.status} /></div>}
          </aside>
        )}
      </section>
    </div>
  );
}
