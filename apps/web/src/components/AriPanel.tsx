import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { agentService } from "../agent/service";
import { useAri } from "../state/ari";
import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";
import { useSettings } from "../state/settings";
import { Ari, ARI_DESCRIPTION } from "./Ari";
import { useAriState } from "./AriCompanion";
import { IconClose, IconSend } from "./icons";
import { ModelSettings } from "./ModelSettings";

const ENTRANCE_SUGGESTIONS = [
  "Which entrance can I use at this venue?",
  "Why is the main entrance a problem for me?",
  "What is still unknown about the alternative entrance?",
];
const SUGGESTIONS = [
  "From Prospect Park to the Brooklyn Botanic Garden at 10am, step-free, and return at 4pm.",
  "I use a wheelchair and need an accessible restroom. Going to the American Museum of Natural History at 11am from Inwood.",
  "Which sample journeys can you assess?",
];

/** The optional assistance panel. It opens only when the visitor asks. Everything it does is also possible in the page. */
export function AriPanel() {
  const { panelOpen, closePanel, context, busy, setBusy, setError, error, log, addEntry, clearLog } = useAri();
  const { update } = useSettings();
  const { proposal } = usePlanner();
  const coverage = useCoverage();
  const navigate = useNavigate();
  const dialog = useRef<HTMLDialogElement>(null);
  const logEnd = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const state = useAriState();

  useEffect(() => {
    if (coverage.status === "ready") agentService.setCoverage(coverage.coverage);
  }, [coverage]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (panelOpen && !d.open) d.showModal();
    if (!panelOpen && d.open) d.close();
  }, [panelOpen]);

  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "nearest" });
  }, [log, busy]);

  async function send(message: string) {
    const trimmed = message.trim();
    if (!trimmed || busy) return;
    if (coverage.status !== "ready") {
      setError("The supported places have not loaded, so Ari cannot read a trip description yet.");
      return;
    }
    addEntry({ role: "user", text: trimmed });
    setText("");
    setError(null);
    setBusy(true);
    try {
      const result = await agentService.ask(trimmed);
      addEntry({ role: "ari", text: result.text || "The agents returned no text.", modeLabel: result.modeLabel, trace: result.trace });
    } catch (e) {
      const reason = e instanceof Error ? e.message : String(e);
      setError(reason);
      addEntry({ role: "ari", text: `The agent runtime did not complete this request: ${reason}` });
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(text);
  }

  return (
    <dialog
      ref={dialog}
      className="ari-panel"
      aria-labelledby="ari-panel-title"
      onClose={closePanel}
      onClick={(e) => {
        if (e.target === dialog.current) closePanel();
      }}
    >
      <div className="ari-panel-inner">
        <header className="ari-panel-head">
          <Ari state={state} size={56} />
          <div>
            <h2 id="ari-panel-title">Ari</h2>
            <p className="small muted" aria-live="polite">{ARI_DESCRIPTION[state]}. Looking at: {context}.</p>
          </div>
          <button type="button" className="icon-btn" onClick={closePanel} aria-label="Close Ari assistance"><IconClose /></button>
        </header>

        <p className="notice small">
          Ari runs on the AccessChain agent network in your browser. Without a model key it uses demonstration mode, where fixed rules read simple
          trip descriptions and no language model is involved. Ari can fill in the planning form for you to review. Ari never changes evidence.
        </p>

        <div className="ari-log" role="log" aria-live="polite" aria-label="Conversation with Ari">
          {log.length === 0 && (
            <div>
              <p className="small muted">Try one of these, or write your own below:</p>
              <ul className="suggestions">
                {(/assessment|entrance/i.test(context) ? ENTRANCE_SUGGESTIONS : SUGGESTIONS).map((s) => (
                  <li key={s}><button type="button" className="suggestion" onClick={() => void send(s)} disabled={busy}>{s}</button></li>
                ))}
              </ul>
            </div>
          )}
          {log.map((entry) => (
            <div key={entry.id} className={`bubble ${entry.role}`}>
              <p className="who">{entry.role === "user" ? "You" : "Ari"}</p>
              <p>{entry.text}</p>
              {entry.modeLabel && <p className="small muted">{entry.modeLabel}</p>}
              {entry.trace && entry.trace.length > 0 && (
                <details>
                  <summary>Behind this answer ({entry.trace.length} recorded events)</summary>
                  <ol className="trace">
                    {entry.trace.map((row) => (
                      <li key={row.seq} data-kind={row.kind}>
                        <strong>{row.label}</strong> <span className="muted">{row.status}{row.durationMs !== undefined ? `, ${Math.round(row.durationMs)} ms` : ""}</span>
                        {row.detail && <div className="small muted trace-detail">{row.detail}</div>}
                      </li>
                    ))}
                  </ol>
                </details>
              )}
            </div>
          ))}
          {busy && <p className="small muted" role="status">The agents are running in your browser…</p>}
          {error && !busy && <p className="small error-text">{error}</p>}
          <div ref={logEnd} />
        </div>

        {proposal && (
          <div className="notice">
            <p className="small"><strong>Ari proposed values for the planning form.</strong> Review and apply them there.</p>
            <button type="button" className="btn small" onClick={() => { closePanel(); navigate("/plan#proposal"); }}>Review on the form</button>
          </div>
        )}

        <form onSubmit={onSubmit} className="ari-form">
          <label htmlFor="ari-input">Describe your trip</label>
          <p className="hint" id="ari-input-hint">Places, times and needs. Please leave out your home address.</p>
          <textarea id="ari-input" data-agent-check="input" value={text} onChange={(e) => setText(e.target.value)} aria-describedby="ari-input-hint" rows={3} />
          <div className="btn-row">
            <button type="submit" className="btn" data-agent-check="send" disabled={busy || !text.trim()}><IconSend width={18} height={18} /> Send</button>
            {log.length > 0 && <button type="button" className="btn secondary" onClick={clearLog}>Clear conversation</button>}
          </div>
        </form>

        <ModelSettings />
        <footer className="ari-panel-foot">
          <button type="button" className="btn quiet small" onClick={() => { update({ ari: "minimized" }); closePanel(); }}>Minimize Ari</button>
          <button type="button" className="btn quiet small" onClick={() => { update({ ari: "off" }); closePanel(); }}>Turn Ari off</button>
        </footer>
      </div>
    </dialog>
  );
}
