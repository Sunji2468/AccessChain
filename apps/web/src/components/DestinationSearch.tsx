import { useId, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";

/** Searches only the places AccessChain can assess. It never invents results. */
export function DestinationSearch({ compact = false }: { compact?: boolean }) {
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
    <form className={`dsearch${compact ? " compact" : ""}`} onSubmit={submit} role="search" aria-label="Find a destination">
      <label htmlFor={`${id}-q`}>Where do you want to go?</label>
      <div className="dsearch-row">
        <input id={`${id}-q`} type="text" list={`${id}-list`} value={text} onChange={(e) => { setText(e.target.value); setMessage(""); }} placeholder="Search supported places" autoComplete="off" aria-describedby={`${id}-hint`} />
        <datalist id={`${id}-list`}>{destinations.map((d) => <option key={d.id} value={d.label} />)}</datalist>
        <button type="submit" className="btn">Plan my journey</button>
      </div>
      <p id={`${id}-hint`} className="hint">Search covers the three museums and gardens we can assess. Nothing is suggested from outside that list.</p>
      {message && <p className="field-error" role="alert">{message}</p>}
    </form>
  );
}
