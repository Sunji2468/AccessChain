import { useState } from "react";
import { Link } from "react-router-dom";
import type { Observation, Source } from "@accesschain/core";
import type { ComputedView } from "../lib/computeView";
import { useAssessment } from "../state/assessment";
import { usePlanner } from "../state/planner";
import { requestFromDraft, useSaved } from "../state/saved";

/** Saves the request and the evidence snapshot behind this assessment, in this browser only. */
export function SaveJourney({ label, observations, sources }: { label: string; observations: Map<string, Observation>; sources: Map<string, Source> }) {
  const a = useAssessment();
  const { draft } = usePlanner();
  const saved = useSaved();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(label);
  const [group, setGroup] = useState("");
  const [note, setNote] = useState("");
  if (a.view.status !== "ready") return null;
  const view = a.view as unknown as ComputedView;
  const existing = saved.journeys.find((j) => j.request.originId === draft.originId && j.request.destinationId === draft.destinationId);
  const request = requestFromDraft(draft, a.arrivalTime);
  const at = new Date().toISOString();

  if (existing) {
    return (
      <div className="save-box">
        <p className="small"><strong>Saved as "{existing.name}".</strong> Its snapshot is from {new Date(existing.snapshots[0]!.evidenceAsOf).toLocaleString()}.</p>
        <div className="btn-row">
          <button type="button" className="btn secondary small" onClick={() => {
            const diff = saved.updateSnapshot(existing.id, view, observations, sources, at, a.events);
            setNote(diff?.unchanged ? "Snapshot updated. Nothing changed since the last one." : `Snapshot updated. ${diff?.segments.length ?? 0} part${diff?.segments.length === 1 ? "" : "s"} changed. See My journeys.`);
          }}>Replace its snapshot with this assessment</button>
          <Link className="btn quiet small" to="/journeys">Open My journeys</Link>
        </div>
        <p role="status" className="small">{note}</p>
      </div>
    );
  }
  return (
    <div className="save-box">
      {!open ? (
        <button type="button" className="btn secondary small" onClick={() => setOpen(true)}>Save this journey</button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const j = saved.save({ name, group, request, view, observations, sources, at, liveEvents: a.events });
            if (j) {
              setNote(`Saved "${j.name}" on this device with the evidence as it stands now.`);
              setOpen(false);
            }
          }}
          className="save-form"
          aria-label="Save this journey"
        >
          <div className="field">
            <label htmlFor="save-name">Name</label>
            <input id="save-name" type="text" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="save-group">Trip or group <span className="muted">(optional)</span></label>
            <input id="save-group" type="text" maxLength={40} value={group} onChange={(e) => setGroup(e.target.value)} placeholder="For example: Spring museum trips" />
          </div>
          <p className="small muted">Saved with the evidence behind it, so you can see later what changed. It stays in this browser. Only place choices, times and your chosen needs are stored, never a typed address.</p>
          <div className="btn-row">
            <button type="submit" className="btn small">Save</button>
            <button type="button" className="btn quiet small" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
      <p role="status" className="small">{saved.error ?? note}</p>
    </div>
  );
}
