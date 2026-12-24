import { Link } from "react-router-dom";
import { AriCompanion } from "../components/AriCompanion";
import { DestinationSearch } from "../components/DestinationSearch";
import { REQUIREMENT_LABEL } from "../lib/format";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";
import { useSaved } from "../state/saved";

export default function Home() {
  const coverage = useCoverage();
  const { draft } = usePlanner();
  const saved = useSaved();
  const cov = coverage.status === "ready" ? coverage.coverage : null;
  const label = (id: string) => cov?.locations.find((l) => l.id === id)?.label ?? id;
  const resume = draft.originId && draft.destinationId ? { from: label(draft.originId), to: label(draft.destinationId) } : null;
  const needs = draft.requirements.filter((r) => r.included);

  return (
    <div className="wrap home">
      <header className="home-head">
        <AriCompanion context="your home screen" message="Where to next? I'll check the whole way, including the door." size={96} compact />
        <div>
          <p className="hand" aria-hidden="true">welcome back</p>
          <h1>Where to next?</h1>
        </div>
      </header>

      <DestinationSearch compact />

      <section className="home-block" aria-labelledby="prefs-title">
        <div className="block-head"><h2 id="prefs-title">Your accessibility needs</h2><Link to="/preferences">Change</Link></div>
        {needs.length === 0 ? (
          <p className="muted">None chosen yet. <Link to="/preferences">Choose what you need</Link> and AccessChain will check each trip against it.</p>
        ) : (
          <ul className="chips" aria-label="Chosen needs">
            {needs.map((r) => <li key={r.kind} className="chip" data-level={r.level}>{REQUIREMENT_LABEL[r.kind]}<span className="chip-level">{r.level === "essential" ? "Essential" : "Preference"}</span></li>)}
          </ul>
        )}
      </section>

      <Link to="/explore" className="map-cta">
        <span className="map-cta-art" aria-hidden="true">
          <svg viewBox="0 0 120 80" width="120" height="80"><rect width="120" height="80" rx="16" fill="var(--sage)" /><path d="M0 52 C30 40 50 66 80 50 S110 44 120 48 V80 H0Z" fill="var(--il-ground)" /><path d="M16 60 C34 30 56 54 74 30 S96 28 104 20" fill="none" stroke="var(--tangerine)" strokeWidth="3.5" strokeDasharray="1 7" strokeLinecap="round" /><circle cx="104" cy="20" r="7" fill="var(--tangerine)" stroke="var(--charcoal)" strokeWidth="2.4" /></svg>
        </span>
        <span><strong>Open the map</strong><span className="small muted map-cta-sub">Find places and see which entrances are documented.</span></span>
      </Link>

      {resume && (
        <section className="home-block" aria-labelledby="resume-title">
          <h2 id="resume-title">Pick up where you left off</h2>
          <Link className="resume" to="/journey/current"><span><strong>{resume.from}</strong> to <strong>{resume.to}</strong></span><span className="btn small">Continue</span></Link>
        </section>
      )}

      <section className="home-block" aria-labelledby="saved-title">
        <div className="block-head"><h2 id="saved-title">Saved destinations</h2><Link to="/saved">See all</Link></div>
        {saved.places.length === 0 ? <p className="muted">Nothing saved on this device yet.</p> : <ul className="chips" aria-label="Saved destinations">{saved.places.map((id) => <li key={id} className="chip"><Link to={`/explore?venue=${id}`}>{label(id)}</Link></li>)}</ul>}
      </section>
    </div>
  );
}
