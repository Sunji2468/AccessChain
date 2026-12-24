import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAssessment } from "../state/assessment";
import { RequirementsEditor } from "../components/RequirementsEditor";
import { useProfiles } from "../state/profiles";
import { useCoverage } from "../state/coverage";
import { OTHER, usePlanner } from "../state/planner";
import { useAri } from "../state/ari";

function ProfilePicker() {
  const { profiles } = useProfiles();
  const { applyRequirements } = usePlanner();
  if (profiles.length === 0) return <p className="small muted">Want to reuse your choices? <Link to="/preferences">Save them as a profile</Link>.</p>;
  return (
    <div className="field">
      <label htmlFor="use-profile">Use a saved profile</label>
      <select id="use-profile" defaultValue="" onChange={(e) => { const p = profiles.find((x) => x.id === e.target.value); if (p) applyRequirements(p.requirements, p.avoidEntranceKinds); }}>
        <option value="">Choose a profile (or set needs below)</option>
        {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
      </select>
      <p className="hint">Changes you make below apply to this trip only. <Link to="/preferences">Manage profiles</Link></p>
    </div>
  );
}

export default function Plan() {
  const coverage = useCoverage();
  const assessment = useAssessment();
  const { draft, setDraft, setRequirement, reset, applySample, proposal, applyProposal, dismissProposal } = usePlanner();
  const { openPanel } = useAri();
  const navigate = useNavigate();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const summary = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (proposal) document.getElementById("proposal")?.scrollIntoView({ block: "nearest" });
  }, [proposal]);

  if (coverage.status === "loading") return <div className="wrap section"><p role="status">Loading supported places…</p></div>;
  if (coverage.status === "error") {
    return (
      <div className="wrap section">
        <h1>Plan a journey</h1>
        <p role="alert">The supported places could not be loaded ({coverage.message}). You can still type places, but nothing can be assessed until the data loads.</p>
      </div>
    );
  }
  const cov = coverage.coverage;
  const starts = cov.locations.filter((l) => l.role === "start");
  const destinations = cov.locations.filter((l) => l.role === "destination");
  const label = (id: string) => cov.locations.find((l) => l.id === id)?.label ?? id;

  const originValue = draft.originId || (draft.originText ? OTHER : "");
  const destValue = draft.destinationId || (draft.destinationText ? OTHER : "");

  function validate(): Record<string, string> {
    const e: Record<string, string> = {};
    if (!draft.originId && !draft.originText.trim()) e["origin"] = "Choose a start area or type where you are starting.";
    if (!draft.destinationId && !draft.destinationText.trim()) e["destination"] = "Choose a destination or type where you are going.";
    if (!draft.departAt) e["depart"] = "Enter when you want to leave.";
    if (draft.returnAt && draft.departAt && draft.returnAt <= draft.departAt) e["return"] = "The return time must be after the departure time.";
    const walk = draft.requirements.find((r) => r.kind === "max_walk");
    if (walk?.included && !(Number(walk.maxMeters) >= 50)) e["maxMeters"] = "Enter a walking limit of at least 50 meters.";
    if (draft.originId && draft.destinationId && !cov.journeys.some((j) => j.originId === draft.originId && j.destinationId === draft.destinationId)) {
      e["pair"] = `No assessed route exists between these two places yet. Assessed journeys: ${cov.journeys.map((j) => j.label).join("; ")}.`;
    } else if ((draft.originText.trim() && !draft.originId) || (draft.destinationText.trim() && !draft.destinationId)) {
      e["pair"] = "Typed places cannot be assessed in this version. Choose places from the lists, or use a sample.";
    }
    if (!draft.requirements.some((r) => r.included && r.level === "essential")) e["requirements"] = "Choose at least one essential need, or the journey has nothing to be checked against.";
    return e;
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => summary.current?.focus());
      return;
    }
    navigate("/journey/current");
  }

  const errorList = Object.entries(errors);
  const needsCurated = !(draft.originId && draft.destinationId);

  return (
    <div className="wrap plan">
      <header className="page-head">
        <p className="eyebrow">Plan a journey</p>
        <h1>Plan your journey</h1>
        <p className="lead">Choose where you are starting and going, and what you need. You can also describe the trip to Ari and review what Ari proposes.</p>
      </header>

      <div className="plan-grid">
        <div>
          {proposal && (
            <section id="proposal" className="proposal" aria-labelledby="proposal-title">
              <h2 id="proposal-title">Ari proposed these values</h2>
              <p className="small muted">Nothing is changed until you apply them. You can edit anything afterward.</p>
              <dl className="kv">
                {proposal.originId && (<><dt>Start</dt><dd>{label(proposal.originId)}</dd></>)}
                {proposal.destinationId && (<><dt>Destination</dt><dd>{label(proposal.destinationId)}</dd></>)}
                {proposal.departTime && (<><dt>Depart</dt><dd>{proposal.departTime}</dd></>)}
                {proposal.returnTime && (<><dt>Return</dt><dd>{proposal.returnTime}</dd></>)}
                {proposal.requirements.map((r) => (
                  <div key={r.kind} className="kv-row"><dt>{cov.requirements.find((x) => x.kind === r.kind)?.label ?? r.kind}</dt><dd>{r.level === "essential" ? "Essential" : "Preference"}{r.maxMeters ? `, ${r.maxMeters} m` : ""}</dd></div>
                ))}
              </dl>
              <div className="btn-row">
                <button type="button" className="btn" onClick={applyProposal}>Apply to the form</button>
                <button type="button" className="btn secondary" onClick={dismissProposal}>Dismiss</button>
              </div>
            </section>
          )}

          {errorList.length > 0 && (
            <div className="error-summary" role="alert" tabIndex={-1} ref={summary}>
              <h2>Please fix {errorList.length === 1 ? "this" : "these"} before continuing</h2>
              <ul>{errorList.map(([k, v]) => (<li key={k}><a href={`#${k === "requirements" ? "req-legend" : k === "pair" ? "origin" : k}`}>{v}</a></li>))}</ul>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate aria-label="Journey details">
            <fieldset>
              <legend>Where</legend>
              <div className="field">
                <label htmlFor="origin">Start</label>
                <p className="hint" id="origin-hint">Pick a neighborhood. Please do not enter your home address.</p>
                <select id="origin" value={originValue} aria-describedby={`origin-hint${errors["origin"] ? " origin-err" : ""}`} aria-invalid={!!errors["origin"]}
                  onChange={(e) => (e.target.value === OTHER ? setDraft({ originId: "" , originText: draft.originText || " " }) : setDraft({ originId: e.target.value, originText: "" }))}>
                  <option value="">Choose a start area</option>
                  {starts.map((l) => (<option key={l.id} value={l.id}>{l.label}</option>))}
                  <option value={OTHER}>Somewhere else (cannot be assessed yet)</option>
                </select>
                {originValue === OTHER && (
                  <input type="text" aria-label="Start, typed" value={draft.originText.trimStart()} onChange={(e) => setDraft({ originText: e.target.value })} placeholder="Neighborhood or station" autoComplete="off" />
                )}
                {errors["origin"] && <p id="origin-err" className="field-error">{errors["origin"]}</p>}
              </div>
              <div className="field">
                <label htmlFor="destination">Destination</label>
                <select id="destination" value={destValue} aria-describedby={errors["destination"] ? "destination-err" : undefined} aria-invalid={!!errors["destination"]}
                  onChange={(e) => (e.target.value === OTHER ? setDraft({ destinationId: "", destinationText: draft.destinationText || " " }) : setDraft({ destinationId: e.target.value, destinationText: "" }))}>
                  <option value="">Choose a destination</option>
                  {destinations.map((l) => (<option key={l.id} value={l.id}>{l.label}</option>))}
                  <option value={OTHER}>Somewhere else (cannot be assessed yet)</option>
                </select>
                {destValue === OTHER && (
                  <input type="text" aria-label="Destination, typed" value={draft.destinationText.trimStart()} onChange={(e) => setDraft({ destinationText: e.target.value })} placeholder="Venue or address" autoComplete="off" />
                )}
                {errors["destination"] && <p id="destination-err" className="field-error">{errors["destination"]}</p>}
              </div>
              <p className="small muted">No place search is connected, so nothing is suggested as you type. Only the places listed above can be assessed.</p>
            </fieldset>

            <fieldset>
              <legend>When</legend>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="depart">Leave at</label>
                  <input id="depart" type="datetime-local" value={draft.departAt} onChange={(e) => setDraft({ departAt: e.target.value })} aria-invalid={!!errors["depart"]} aria-describedby={errors["depart"] ? "depart-err" : undefined} />
                  {errors["depart"] && <p id="depart-err" className="field-error">{errors["depart"]}</p>}
                </div>
                <div className="field">
                  <label htmlFor="return">Return at <span className="muted">(optional)</span></label>
                  <input id="return" type="datetime-local" value={draft.returnAt} onChange={(e) => setDraft({ returnAt: e.target.value })} aria-invalid={!!errors["return"]} aria-describedby={errors["return"] ? "return-err" : undefined} />
                  {errors["return"] && <p id="return-err" className="field-error">{errors["return"]}</p>}
                </div>
                <div className="field">
                  <label htmlFor="arrive">Planned arrival at the venue</label>
                  <input id="arrive" type="time" value={assessment.arrivalTime} onChange={(e) => e.target.value && assessment.setArrivalTime(e.target.value)} aria-describedby="arrive-hint" />
                  <p id="arrive-hint" className="hint">Entrance opening hours are checked against this. Until you change it, your departure time is used.</p>
                </div>
              </div>
            </fieldset>

            <ProfilePicker />
            <RequirementsEditor errors={errors} />

            {needsCurated && (draft.originText.trim() || draft.destinationText.trim()) && (
              <p className="notice small" role="note">Typed places are kept as you wrote them. This version can only assess the curated places in the lists, so a typed place will not get an assessment.</p>
            )}

            <div className="btn-row sticky-actions">
              <button type="submit" className="btn">Assess this journey</button>
              <button type="button" className="btn secondary" onClick={() => { reset(); setErrors({}); }}>Clear the form</button>
            </div>
          </form>
        </div>

        <aside className="plan-aside" aria-label="Help with planning">
          <section className="aside-block" aria-labelledby="coverage-title">
            <h2 id="coverage-title">What this covers</h2>
            <p className="small">{cov.coverage}</p>
            <p className="small muted">{cov.note}</p>
          </section>
          <section className="aside-block" aria-labelledby="sample-title">
            <h2 id="sample-title">Start from a sample</h2>
            <p className="small muted">No account needed. A sample fills in the form for you to change.</p>
            <ul className="plain">
              {cov.samples.map((s) => (
                <li key={s.id}><button type="button" className="btn secondary small" onClick={() => applySample(s.id, cov)}>{s.label}</button></li>
              ))}
            </ul>
            <button type="button" className="btn quiet small" onClick={() => openPanel("planning a journey")}>Or describe it to Ari</button>
            <p className="small"><Link to="/explore">See all sample journeys</Link></p>
          </section>
        </aside>
      </div>
    </div>
  );
}
