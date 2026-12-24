import { Link } from "react-router-dom";
import { StatusBadge } from "./StatusBadge";
import { VenueStatusBadge } from "./VenueStatusBadge";
import { formatTime } from "../lib/format";
import type { VenueSummary } from "../lib/venueSummaries";

/** What AccessChain knows about one venue, for the traveler's needs. It never claims more than the evidence. */
export function VenueSheet({ venue, starts, onPlan, onPlanFrom, capturedAt, selectedEntranceId, onSelectEntrance, showOsm, onShowOsm, isSaved, onToggleSaved }: {
  venue: VenueSummary;
  starts: Array<{ id: string; label: string }>;
  onPlan: () => void;
  onPlanFrom: (startId: string) => void;
  capturedAt: string;
  selectedEntranceId: string | null;
  onSelectEntrance: (id: string) => void;
  showOsm?: boolean;
  onShowOsm?: (on: boolean) => void;
  isSaved?: boolean;
  onToggleSaved?: () => void;
}) {
  const { choice } = venue;
  return (
    <div className="venue-sheet-body">
      <VenueStatusBadge status={venue.status} />
      <details className="sheet-why">
        <summary>Why this result</summary>
        <p className="sheet-summary">{choice.summary}</p>
        {choice.primaryProblem && <p className="small"><strong>The main entrance:</strong> {choice.primaryProblem.explanation}</p>}
      </details>

      <h3 className="sheet-h">Entrances</h3>
      <ul className="sheet-entrances">
        {choice.ranked.map((r) => (
          <li key={r.entranceId}>
            <button type="button" className="sheet-entrance" aria-pressed={selectedEntranceId === r.entranceId} onClick={() => onSelectEntrance(r.entranceId)}>
              <span>{r.name}{r.entranceId === choice.recommendedId ? " (best documented option)" : ""}</span>
              <StatusBadge condition={r.condition} />
            </button>
          </li>
        ))}
      </ul>
      {selectedEntranceId && (
        <p className="small">
          <Link to={`/entrances/${venue.venueId}/${selectedEntranceId}`}>Open the full page for this entrance</Link>
        </p>
      )}

      {onShowOsm && (
        <label className="check-line small">
          <input type="checkbox" checked={Boolean(showOsm)} onChange={(e) => onShowOsm(e.target.checked)} />
          <span>Show unnamed entrance points from OpenStreetMap on the map. Their accessibility is not documented.</span>
        </label>
      )}
      <div className="btn-row">
        <button type="button" className="btn" onClick={onPlan}>Plan a journey here</button>
        {onToggleSaved && <button type="button" className="btn secondary" aria-pressed={Boolean(isSaved)} onClick={onToggleSaved}>{isSaved ? "Saved. Remove" : "Save this place"}</button>}
      </div>
      {starts.length > 0 && (
        <div>
          <h3 className="sheet-h">Journeys with saved evidence</h3>
          <ul className="plain">
            {starts.map((s) => <li key={s.id}><button type="button" className="btn secondary small" onClick={() => onPlanFrom(s.id)}>From {s.label}</button></li>)}
          </ul>
        </div>
      )}
      <p className="small muted">Saved snapshot from {formatTime(capturedAt)}, not live data. {venue.sourceCount} sources. Conditions can change.</p>
    </div>
  );
}
