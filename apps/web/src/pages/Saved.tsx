import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { VenueStatusBadge } from "../components/VenueStatusBadge";
import { computeVenueSummaries } from "../lib/venueSummaries";
import { useFixtures } from "../state/fixtures";
import { usePlanner } from "../state/planner";
import { useSaved } from "../state/saved";

export default function Saved() {
  const saved = useSaved();
  const fixtures = useFixtures();
  const { draft, setDraft } = usePlanner();
  const navigate = useNavigate();
  const summaries = useMemo(() => (fixtures.status === "ready" ? computeVenueSummaries(fixtures.bundle, fixtures.entrances, draft, "11:00") : []), [fixtures, draft]);
  const mine = summaries.filter((v) => saved.places.includes(v.venueId));

  return (
    <div className="wrap section">
      <p className="hand" aria-hidden="true">saved for later</p>
      <h1>Saved destinations</h1>
      <p className="small muted">Places you saved from Explore. Their status is judged against your current needs from the saved snapshot, so it can change when your needs do.</p>
      {fixtures.status === "loading" && <p role="status">Loading…</p>}
      {fixtures.status === "error" && <p role="alert">The places could not be loaded ({fixtures.message}).</p>}
      {fixtures.status === "ready" && mine.length === 0 && (
        <div className="empty">
          <p><strong>No saved destinations yet.</strong> Open a place on the map and choose “Save this place”.</p>
          <p><Link className="btn" to="/explore">Explore places</Link></p>
        </div>
      )}
      <ul className="venue-list">
        {mine.map((v) => (
          <li key={v.venueId}>
            <div className="venue-card static">
              <span className="venue-name">{v.label}</span>
              <VenueStatusBadge status={v.status} />
              <p className="small">{v.choice.summary}</p>
              <div className="btn-row">
                <Link className="btn secondary small" to={`/explore?venue=${v.venueId}`}>Show on the map</Link>
                <button type="button" className="btn small" onClick={() => { setDraft({ destinationId: v.venueId, destinationText: "" }); navigate("/plan"); }}>Plan a journey here</button>
                <button type="button" className="btn quiet small" onClick={() => saved.togglePlace(v.venueId)}>Remove</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
