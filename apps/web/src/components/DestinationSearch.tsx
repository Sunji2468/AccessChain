import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";

/** Searches only the places AccessChain can assess. It never invents results. */
export function DestinationSearch({ compact = false, hero = false }: { compact?: boolean; hero?: boolean }) {
  const coverage = useCoverage();
  const { setDraft } = usePlanner();
  const navigate = useNavigate();
  const id = useId();
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const destinations = coverage.status === "ready" ? coverage.coverage.locations.filter((l) => l.role === "destination") : [];

  function submit(event: FormEvent) {
    event.preventDefault();
    const q = text.trim().toLowerCase();
    if (!q) {
      navigate("/plan");
      return;
    }
    const hit = destinations.find((d) => d.label.toLowerCase() === q || d.aliases.some((a) => a === q) || d.label.toLowerCase().includes(q));
    if (hit) {
      setDraft({ destinationId: hit.id, destinationText: "" });
      navigate("/plan");
    } else {
      setMessage(`"${text.trim()}" is not a place AccessChain can assess yet. Supported: ${destinations.map((d) => d.label).join(", ")}.`);
    }
  }

  return (
    <form className={`dsearch${compact ? " compact" : ""}${hero ? " hero" : ""}`} onSubmit={submit} role="search" aria-label="Find a destination">
      <label htmlFor={`${id}-q`} className={hero ? "visually-hidden" : undefined}>Where do you want to go?</label>
      <div className="dsearch-row">
        {hero && <svg className="dsearch-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>}
        <input id={`${id}-q`} type="text" list={`${id}-list`} value={text} onChange={(e) => { setText(e.target.value); setMessage(""); }} placeholder={hero ? "Search places, museums, and gardens" : "Search supported places"} autoComplete="off" aria-describedby={`${id}-hint`} />
        <datalist id={`${id}-list`}>{destinations.map((d) => <option key={d.id} value={d.label} />)}</datalist>
        <button type="submit" className="btn">Plan my journey</button>
      </div>
      <p id={`${id}-hint`} className={hero ? "visually-hidden" : "hint"}>Search covers the three museums and gardens we can assess. Nothing is suggested from outside that list.</p>
      {message && <p className="field-error" role="alert">{message}</p>}
    </form>
  );
}
