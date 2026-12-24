import { useState } from "react";
import { Link } from "react-router-dom";
import { RequirementsEditor } from "../components/RequirementsEditor";
import { REQUIREMENT_LABEL } from "../lib/format";
import { usePlanner } from "../state/planner";
import { useProfiles } from "../state/profiles";

export default function Preferences() {
  const { draft, applyRequirements } = usePlanner();
  const { profiles, defaultId, save, rename, remove, setDefault } = useProfiles();
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const chosen = draft.requirements.filter((r) => r.included).length;

  return (
    <div className="wrap section prefs">
      <p className="hand" aria-hidden="true">your needs, your way</p>
      <h1>Accessibility needs</h1>
      <p className="lead-sm">Choose what a trip must have and what you would like to have. You can use your choices for one trip, or save them as a profile for next time. We do not ask for a diagnosis or any medical history.</p>

      <section aria-labelledby="trip-title" className="prefs-block">
        <h2 id="trip-title">For this trip</h2>
        <p className="small muted">These choices apply to the journey you plan next. They are not saved unless you save them as a profile below.</p>
        <RequirementsEditor />
        <form
          className="save-profile"
          onSubmit={(e) => {
            e.preventDefault();
            if (chosen === 0) {
              setNote("Choose at least one need before saving a profile.");
              return;
            }
            const p = save(name, draft.requirements, draft.avoidEntranceKinds);
            setNote(`Saved "${p.name}" on this device.`);
            setName("");
          }}
        >
          <label htmlFor="profile-name">Save these choices as a profile</label>
          <div className="dsearch-row">
            <input id="profile-name" type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="For example: Museum days" autoComplete="off" />
            <button type="submit" className="btn secondary">Save profile</button>
          </div>
          <p className="small muted">The profile name is the only free text. Profiles stay in this browser.</p>
        </form>
        <p role="status" className="small">{note}</p>
        <p><Link className="btn" to="/plan">Plan a journey with these needs</Link></p>
      </section>

      <section aria-labelledby="saved-title" className="prefs-block">
        <h2 id="saved-title">Saved profiles</h2>
        {profiles.length === 0 ? (
          <p className="muted">No profiles yet. Choose your needs above and save them to reuse later.</p>
        ) : (
          <ul className="profile-list">
            {profiles.map((p) => (
              <li key={p.id} className="profile">
                <div className="profile-head">
                  <label className="visually-hidden" htmlFor={`name-${p.id}`}>Name of profile {p.name}</label>
                  <input id={`name-${p.id}`} type="text" defaultValue={p.name} maxLength={60} onBlur={(e) => e.target.value.trim() && e.target.value !== p.name && rename(p.id, e.target.value)} />
                  {defaultId === p.id && <span className="tag">Starts with this</span>}
                </div>
                <ul className="chips" aria-label={`Needs in ${p.name}`}>
                  {p.requirements.map((r) => <li key={r.kind} className="chip" data-level={r.level}>{REQUIREMENT_LABEL[r.kind]}<span className="chip-level">{r.level === "essential" ? "Essential" : "Preference"}</span></li>)}
                  {p.requirements.length === 0 && <li className="small muted">No needs chosen.</li>}
                </ul>
                <div className="btn-row">
                  <button type="button" className="btn small" onClick={() => { applyRequirements(p.requirements, p.avoidEntranceKinds); setNote(`Using "${p.name}" for this trip.`); }}>Use for this trip</button>
                  <button type="button" className="btn secondary small" onClick={() => { save(p.name, draft.requirements, draft.avoidEntranceKinds, p.id); setNote(`Updated "${p.name}" with the choices above.`); }}>Update from the choices above</button>
                  <button type="button" className="btn secondary small" aria-pressed={defaultId === p.id} onClick={() => setDefault(defaultId === p.id ? null : p.id)}>{defaultId === p.id ? "Stop starting with this" : "Start with this"}</button>
                  <button type="button" className="btn quiet small" onClick={() => { remove(p.id); setNote(`Deleted "${p.name}".`); }}>Delete</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
