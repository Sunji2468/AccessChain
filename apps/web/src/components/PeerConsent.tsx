import { useEffect, useRef, useState } from "react";
import { agentService, type ConsentDecision, type ConsentRequest } from "../agent/service";
interface Pending { request: ConsentRequest; resolve: (d: ConsentDecision) => void }
/**
 * The step before any contact with another site. The agent runtime waits for the visitor's answer. Closing the dialog,
 * pressing Escape or having no dialog at all is a refusal.
 */
export function PeerConsent() {
  const [queue, setQueue] = useState<Pending[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    agentService.setConsentHandler((request) => new Promise<ConsentDecision>((resolve) => setQueue((q) => [...q, { request, resolve }])));
    return () => agentService.setConsentHandler(null);
  }, []);
  const current = queue[0];
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (current && !d.open) d.showModal();
    if (!current && d.open) d.close();
  }, [current]);
  const answer = (decision: ConsentDecision) => {
    if (!current) return;
    current.resolve(decision);
    setQueue((q) => q.slice(1));
  };
  const r = current?.request;
  return (
    <dialog ref={dialog} className="consent-dialog" role="alertdialog" aria-labelledby="consent-title" aria-describedby="consent-body" onCancel={(e) => { e.preventDefault(); answer("decline"); }}>
      {r && (
        <div className="consent-inner">
          <h2 id="consent-title">Contact another site?</h2>
          <div id="consent-body">
            <p>Ari wants to contact <strong>{r.peerLabel}</strong> at <code>{r.peerOrigin}</code>. That site is run by someone else, and AccessChain does not control what it does with the request.</p>
            <p className="small"><strong>What would be sent:</strong> {r.requestText ? (r.requestText.length > 300 ? `${r.requestText.slice(0, 300)}…` : r.requestText) : "The question Ari is working on."}</p>
            {r.est?.costText && <p className="small muted">Estimated model cost: {r.est.costText}.</p>}
            <p className="small muted">If you decline, Ari carries on without it.</p>
          </div>
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => answer("allow")}>Allow this once</button>
            <button type="button" className="btn secondary" onClick={() => answer("always")}>Always allow {r.peerOrigin} in this tab</button>
            <button type="button" className="btn secondary" onClick={() => answer("decline")} autoFocus>Decline</button>
          </div>
        </div>
      )}
    </dialog>
  );
}
