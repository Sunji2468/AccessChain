import { useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { entranceSegmentId, openingObservations, type Entrance, type Observation, type Source } from "@accesschain/core";
import { EvidenceItem } from "../components/EvidenceItem";
import { StatusBadge } from "../components/StatusBadge";
import { arrivalFrom, entranceChoice } from "../lib/entrances";
import { requirementsFromDraft } from "../lib/assess";
import { REQUIREMENT_LABEL, formatTime } from "../lib/format";
import { useAri } from "../state/ari";
import { useAssessment } from "../state/assessment";
import { useFixtures } from "../state/fixtures";
import { usePlanner } from "../state/planner";
const KIND_LABEL: Record<Entrance["kind"], string> = { main: "Main entrance", secondary: "Other entrance", transit: "Transit connection", service: "Service entrance", other: "Other access point" };
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const FINDING: Record<Observation["finding"], string> = { supported: "Documented", barrier: "Documented barrier", unknown: "Not documented", source_unavailable: "Source could not be read" };
type Row = { label: string; items: Observation[]; none: string };
const has = (o: Observation, features: string[]) => o.feature !== undefined && features.includes(o.feature);
/** One entrance: what is documented, what is not, and how it measures against the traveler's needs. */
export default function EntrancePage() {
  const { venue: venueId = "", entrance: entranceId = "" } = useParams();
  const fixtures = useFixtures();
  const { draft, setDraft } = usePlanner();
  const a = useAssessment();
  const { openPanel } = useAri();
  const navigate = useNavigate();
  const ready = fixtures.status === "ready" ? fixtures : null;
  const venue = ready?.entrances.venues[venueId];
  const entrance = venue?.entrances.find((e) => e.id === entranceId);
  const requirements = useMemo(() => requirementsFromDraft(draft), [draft]);
  const result = useMemo(() => {
    if (!ready || !venue || !entrance) return null;
    const arrival = arrivalFrom(draft, a.arrivalTime);
    const sources: Source[] = [...ready.bundle.sources, a.traveler];
    const choice = entranceChoice(venue, sources, requirements, arrival, ready.bundle.capturedAt, [], draft.avoidEntranceKinds);
    return { arrival, choice, sources };
  }, [ready, venue, entrance, draft, a.arrivalTime, requirements, a.traveler]);
  if (fixtures.status === "loading") return <div className="wrap section"><p role="status">Loading the saved evidence…</p></div>;
  if (fixtures.status === "error") return <div className="wrap section"><h1>Evidence could not be loaded</h1><p role="alert">{fixtures.message}. Nothing can be shown without it, and no substitute was used.</p></div>;
  if (!venue || !entrance || !result || !ready) {
    return (
      <div className="wrap section">
        <h1>Entrance not found</h1>
        <p>No saved record exists for this entrance. AccessChain only shows entrances it has evidence for.</p>
        <Link className="btn" to="/explore">Back to Explore</Link>
      </div>
    );
  }
  const { choice, arrival, sources } = result;
  const mine = choice.ranked.find((r) => r.entranceId === entrance.id)!;
  const entranceSeg = entranceSegmentId(entrance.id, "entrance");
  const approachSeg = entranceSegmentId(entrance.id, "approach");
  const hoursObs = openingObservations(entrance, entranceSeg, arrival, ready.bundle.capturedAt);
  const own = [...venue.observations.filter((o) => o.segmentId.startsWith(`ent.${entrance.id}.`)), ...hoursObs];
  const entranceObs = own.filter((o) => o.segmentId === entranceSeg);
  const rows: Row[] = [
    { label: "Step-free access", items: entranceObs.filter((o) => has(o, ["step_free", "ramp", "elevator"]) || ((o.requirement === "step_free" || o.requirement === "avoid_stairs") && !o.feature)), none: "Not documented for this entrance." },
    { label: "Doors", items: entranceObs.filter((o) => has(o, ["door", "automatic_door", "door_width"])), none: "Door type and width are not documented." },
    { label: "Assistance or intercom", items: entranceObs.filter((o) => has(o, ["intercom", "staff_assistance"]) || o.requirement === "independent_entry"), none: "Not documented. It is not known whether you can enter without help." },
    { label: "Temporary closures", items: own.filter((o) => has(o, ["closure"]) || o.evidenceKind === "closure_notice"), none: "No closure notice was found in the sources read. That does not mean none exists." },
    { label: "Final approach", items: own.filter((o) => o.segmentId === approachSeg), none: "No source documents the path to this entrance." },
  ];
  const needs = draft.requirements.filter((r) => r.included);
  const alternatives = choice.ranked.filter((r) => r.entranceId !== entrance.id && r.condition !== "barrier" && !r.excluded);
  const sourceFor = (id: string) => sources.find((s) => s.id === id);
  const roleFor = (o: Observation) => mine.assessment.segments.flatMap((s) => s.requirements.flatMap((r) => r.evidence)).find((e) => e.observationId === o.id)?.role;
  const outstanding = mine.outstanding;
  const status = mine.condition;
  return (
    <div className="wrap entrance-page">
      <nav aria-label="Breadcrumb" className="small"><Link to="/explore">Explore</Link> / <Link to={`/explore?venue=${venue.venueId}`}>{venue.label}</Link> / {entrance.name}</nav>
      <header className="ep-head">
        <p className="eyebrow">{KIND_LABEL[entrance.kind]}{entrance.levelOrFloor ? ` · ${entrance.levelOrFloor}` : ""}</p>
        <h1>{entrance.name}</h1>
        <p className="muted">
          {entrance.location ? `Location documented by ${sourceFor(entrance.location.sourceId)?.name ?? "a source"} (${entrance.location.basis === "osm" ? "OpenStreetMap" : entrance.location.basis}).` : "No source gives a location for this entrance, so it is not placed on the map."}
          {" "}{entrance.description}
        </p>
      </header>
      <section className="ep-assess" data-condition={status} aria-labelledby="ep-assess-title">
        <h2 id="ep-assess-title">For your needs</h2>
        <StatusBadge condition={status} />
        {mine.excluded && <p className="small">You chose to avoid this kind of entrance, so it is shown but never recommended.</p>}
        <p>
          {status === "supported" && "Every need you marked essential has current support for this entrance."}
          {status === "barrier" && (mine.assessment.segments.flatMap((s) => s.requirements).find((q) => q.condition === "barrier")?.explanation ?? "A barrier is documented.")}
          {status !== "supported" && status !== "barrier" && "Not confirmed. The sources do not yet show that this entrance meets everything you need."}
        </p>
        {outstanding.length > 0 && status !== "barrier" && (
          <ul className="small">{outstanding.map((o) => <li key={o}>{o.replace(/^[a-z_ ]+: /, (m) => m.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()))}</li>)}</ul>
        )}
        <p className="small muted">
          Checked against: {needs.length === 0 ? "no needs chosen yet, so this is only a check of the documented facts" : needs.map((n) => `${REQUIREMENT_LABEL[n.kind]} (${n.level === "essential" ? "essential" : "preference"})`).join(", ")}. <Link to="/preferences">Change needs</Link>
        </p>
      </section>
      <section className="ep-facts" aria-labelledby="ep-facts-title">
        <h2 id="ep-facts-title">What the sources say</h2>
        <div className="field inline ep-arrival">
          <label htmlFor="ep-arrival">Planned arrival</label>
          <input id="ep-arrival" type="time" value={a.arrivalTime} onChange={(e) => e.target.value && a.setArrivalTime(e.target.value)} />
          <span className="small muted">{DAY[arrival.day]}</span>
        </div>
        <dl className="ep-grid">
          <div>
            <dt>Opening hours</dt>
            <dd>
              {entrance.openingWindows?.length ? (
                <>
                  <ul className="plain small">
                    {entrance.openingWindows.map((w, i) => <li key={i}>{w.days.length === 7 ? "Every day" : w.days.map((d) => DAY[d]!.slice(0, 3)).join(", ")}: {w.from} to {w.to}</li>)}
                  </ul>
                  <p className="small">{entrance.hoursCoverage === "complete" ? "The source states all the hours." : "The source names only some times, so other times are unknown."} {hoursObs[0]?.claim}</p>
                </>
              ) : "Not documented."}
            </dd>
          </div>
          {rows.map((r) => (
            <div key={r.label}>
              <dt>{r.label}</dt>
              <dd>
                {r.items.length === 0 ? <span className="muted">{r.none}</span> : (
                  <ul className="plain small">
                    {r.items.map((o) => <li key={o.id}><strong>{o.scope === "building" ? "About the whole venue, so it does not count for this entrance" : FINDING[o.finding]}.</strong> {o.claim}</li>)}
                  </ul>
                )}
              </dd>
            </div>
          ))}
        </dl>
        {entrance.connections && (
          <p className="small">
            {entrance.connections.transit?.length ? <>Connects to: {entrance.connections.transit.join(", ")}. </> : null}
            {entrance.connections.pickupDropoff ? <>Pick-up and drop-off: {entrance.connections.pickupDropoff}. </> : null}
            {entrance.connections.walkways ? <>Walkways: {entrance.connections.walkways}.</> : null}
          </p>
        )}
      </section>
      <section aria-labelledby="ep-alt-title" className="ep-alt">
        <h2 id="ep-alt-title">Other entrances to this venue</h2>
        {alternatives.length === 0 ? <p className="muted">No other entrance is documented without a barrier.</p> : (
          <ul className="sheet-entrances">
            {alternatives.map((r) => (
              <li key={r.entranceId}>
                <Link className="sheet-entrance" to={`/entrances/${venue.venueId}/${r.entranceId}`}>
                  <span>{r.name}{r.entranceId === choice.recommendedId ? " (best documented option)" : ""}</span>
                  <StatusBadge condition={r.condition} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className="small muted">An entrance listed here has no documented barrier. That is not the same as confirmed access.</p>
      </section>
      <details className="src-details">
        <summary>Sources and last verification ({own.length})</summary>
        <p className="small muted">Saved snapshot read {formatTime(ready.entrances.capturedAt)}. This is not live data, and conditions can change. Reasons are computed by fixed rules, not by a language model.</p>
        {own.length === 0 && <p className="small muted">No source describes this entrance, so nothing is recorded as known.</p>}
        {own.map((o) => <EvidenceItem key={o.id} observation={o} source={sourceFor(o.sourceId)} role={roleFor(o)} asOf={ready.bundle.capturedAt} />)}
        {venue.notes.map((n) => <p key={n} className="small muted">{n}</p>)}
      </details>
      <div className="btn-row ep-actions">
        <button type="button" className="btn" onClick={() => { setDraft({ destinationId: venue.venueId, destinationText: "" }); navigate("/plan"); }}>Plan a journey here</button>
        <button type="button" className="btn secondary" onClick={() => openPanel(`the ${entrance.name} (${status})`)}>Ask Ari about this entrance</button>
      </div>
    </div>
  );
}
