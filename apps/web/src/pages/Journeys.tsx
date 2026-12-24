import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CONDITION_LABEL, JOURNEY_LABEL } from "@accesschain/core";
import { StatusBadge } from "../components/StatusBadge";
import { formatTime } from "../lib/format";
import type { SnapshotDiff } from "../lib/snapshot";
import { useAri } from "../state/ari";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";
import { draftFromRequest, useSaved, type SavedJourney } from "../state/saved";

function DiffView({ diff }: { diff: SnapshotDiff }) {
  if (diff.unchanged) return <p className="small">Checked {formatTime(diff.checkedAt)}. Nothing changed since {formatTime(diff.previousAt)}.</p>;
  return (
    <div className="diff">
      <p className="small"><strong>Checked {formatTime(diff.checkedAt)}, compared with {formatTime(diff.previousAt)}.</strong>{diff.journeyChanged ? ` The journey went from "${CONDITION_LABEL[diff.from]}" to "${CONDITION_LABEL[diff.to]}".` : " The overall result did not change."}</p>
      {diff.entranceChanged && <p className="small">Entrance result changed: {diff.entranceChanged.to ?? "no entrance data now"}.</p>}
      <ul className="diff-list">
        {diff.segments.map((s) => (
          <li key={s.segmentId}>
            <p className="small"><strong>{s.label}.</strong> {s.conditionChanged ? `${CONDITION_LABEL[s.from]} to ${CONDITION_LABEL[s.to]}.` : s.reasonChanged ? "The reason changed." : "The condition is the same, but its evidence changed."}</p>
            <ul className="small">
              {s.changed.map((c) => <li key={c.after.id}>Changed: {c.after.sourceName} ({c.after.provenance}, read {formatTime(c.after.retrievedAt)}). Was "{c.before.claim}". Now "{c.after.claim}"</li>)}
              {s.added.map((e) => <li key={e.id}>New: {e.sourceName} ({e.provenance}, read {formatTime(e.retrievedAt)}). {e.claim}</li>)}
              {s.removed.map((e) => <li key={e.id}>No longer relied on: {e.sourceName}. {e.claim}</li>)}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Card({ j, label, open, onToggle }: { j: SavedJourney; label: (id: string) => string; open: boolean; onToggle: (open: boolean) => void }) {
  const saved = useSaved();
  const { loadRequest } = usePlanner();
  const { openPanel } = useAri();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(j.name);
  const [group, setGroup] = useState(j.group);
  const [confirm, setConfirm] = useState(false);
  const [msg, setMsg] = useState("");
  const latest = j.snapshots[0]!;
  const busy = saved.rechecking === j.id;
  const a = latest.assessment;

  const planned = j.request.departAt ? new Date(j.request.departAt).toLocaleDateString(undefined, { dateStyle: "medium" }) : "No date set";
  return (
    <li className="saved-card" data-condition={a.condition}>
      <div className="saved-head">
        <h3>{j.pinned ? "Pinned: " : ""}{j.name}</h3>
        <StatusBadge condition={a.condition} label={JOURNEY_LABEL[a.condition]} />
      </div>
      <dl className="saved-meta">
        <div><dt>Destination</dt><dd>{label(j.request.destinationId)}</dd></div>
        <div><dt>From</dt><dd>{label(j.request.originId)}</dd></div>
        <div><dt>Planned</dt><dd>{planned}</dd></div>
        <div><dt>Last checked</dt><dd>{formatTime(latest.takenAt)}</dd></div>
      </dl>
      <p className="small muted">
        <span className="tag">{latest.mode === "rechecked" ? "Rechecked live" : "Saved snapshot"}</span>{" "}
        Evidence as of {formatTime(latest.evidenceAsOf)}.{latest.mode === "saved" ? " That is not live data." : ""}
      </p>
      {latest.liveRead && !latest.liveRead.ok && <p className="small" role="note">The last live read failed: {latest.liveRead.detail}</p>}
      {j.lastDiff && <DiffView diff={j.lastDiff} />}
      <p role="status" className="small">{busy ? "Reading the MTA outage feed…" : msg}</p>
      {editing && (
        <form className="save-form" onSubmit={(e) => { e.preventDefault(); saved.rename(j.id, name); saved.setGroup(j.id, group); setEditing(false); }}>
          <div className="field"><label htmlFor={`n-${j.id}`}>Name</label><input id={`n-${j.id}`} type="text" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="field"><label htmlFor={`g-${j.id}`}>Trip or group</label><input id={`g-${j.id}`} type="text" maxLength={40} value={group} onChange={(e) => setGroup(e.target.value)} /></div>
          <div className="btn-row"><button type="submit" className="btn small">Save changes</button><button type="button" className="btn quiet small" onClick={() => setEditing(false)}>Cancel</button></div>
        </form>
      )}
      {confirm ? (
        <div className="saved-actions" role="group" aria-label={`Delete ${j.name}?`}>
          <span className="small">Delete "{j.name}" and its history?</span>
          <button type="button" className="btn small" onClick={() => saved.remove(j.id)}>Yes, delete it</button>
          <button type="button" className="btn quiet small" onClick={() => setConfirm(false)}>Keep it</button>
        </div>
      ) : (
        <div className="saved-actions">
          <button type="button" className="btn small" onClick={() => { loadRequest(draftFromRequest(j.request)); navigate("/journey/current"); }}>Open</button>
          <button type="button" className="btn secondary small" disabled={busy} onClick={async () => {
            const d = await saved.recheck(j.id);
            setMsg(d ? (d.unchanged ? "Reassessed. Nothing changed." : `Reassessed. ${d.segments.length} part${d.segments.length === 1 ? "" : "s"} changed.`) : "The reassessment could not run.");
          }}>{busy ? "Reassessing…" : "Reassess"}</button>
          <span className="grow" />
          <button type="button" className="btn quiet small" aria-pressed={j.pinned} onClick={() => saved.togglePin(j.id)}>{j.pinned ? "Unpin" : "Pin"}</button>
          <button type="button" className="btn quiet small" onClick={() => setEditing(true)}>Rename or group</button>
          <button type="button" className="btn quiet small" onClick={() => openPanel(`the saved journey "${j.name}"`)}>Ask Ari</button>
          <button type="button" className="btn quiet small" onClick={() => setConfirm(true)}>Delete</button>
        </div>
      )}
      <details open={open} onToggle={(e) => onToggle(e.currentTarget.open)}>
        <summary>History ({j.snapshots.length} {j.snapshots.length === 1 ? "check" : "checks"})</summary>
        <ol className="small">
          {j.snapshots.map((s) => <li key={s.takenAt}>{formatTime(s.takenAt)}: {s.mode === "rechecked" ? "live recheck" : "saved snapshot"}, {CONDITION_LABEL[s.assessment.condition].toLowerCase()}. Evidence as of {formatTime(s.evidenceAsOf)}.</li>)}
        </ol>
      </details>
    </li>
  );
}

export default function Journeys() {
  const saved = useSaved();
  // Open panels are kept here, not inside each card, because a card is remounted when it moves to another group.
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const toggle = (id: string, open: boolean) => setOpenIds((prev) => { if (prev.has(id) === open) return prev; const next = new Set(prev); if (open) next.add(id); else next.delete(id); return next; });
  const coverage = useCoverage();
  const label = (id: string) => (coverage.status === "ready" ? coverage.coverage.locations.find((l) => l.id === id)?.label : undefined) ?? id;
  const sorted = [...saved.journeys].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
  const groups = [...new Set(sorted.map((j) => j.group))];

  return (
    <div className="wrap section">
      <h1>My journeys</h1>
      <p className="muted lead-sm">Journeys are reassessed when you press <strong>Reassess</strong>, while this page is open. AccessChain does not watch journeys in the background and cannot notify you when something changes. Everything stays in this browser.</p>
      {saved.error && <p role="alert" className="field-error">{saved.error}</p>}
      {sorted.length === 0 ? (
        <div className="empty">
          <p><strong>No saved journeys yet.</strong> Plan a journey, then choose “Save this journey” on its results page.</p>
          <p><Link className="btn" to="/plan">Plan a journey</Link></p>
        </div>
      ) : (
        groups.map((g) => (
          <section key={g || "none"} aria-labelledby={`grp-${g || "none"}`}>
            <h2 id={`grp-${g || "none"}`} className="group-title">{g || "Saved journeys"}</h2>
            <ul className="saved-list">{sorted.filter((j) => j.group === g).map((j) => <Card key={j.id} j={j} label={label} open={openIds.has(j.id)} onToggle={(o) => toggle(j.id, o)} />)}</ul>
          </section>
        ))
      )}
    </div>
  );
}
