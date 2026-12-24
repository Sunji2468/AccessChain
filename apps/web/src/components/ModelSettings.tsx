import { useId, useState, useSyncExternalStore, type FormEvent } from "react";
import { agentService } from "../agent/service";
import { getModelSettings, resolvedProvider, setModelSettings, subscribeModelSettings } from "../agent/modelSettings";
import { PROVIDERS, hostOf, providerById, providerForKey } from "../agent/providers";
/**
 * Optional: run the agents on the visitor's own language model. The key stays in this browser and is attached only to
 * requests for the provider the visitor chose. Saving it is the visitor's explicit consent to that.
 */
export function ModelSettings() {
  const id = useId();
  const saved = useSyncExternalStore(subscribeModelSettings, getModelSettings, () => null);
  const [providerId, setProviderId] = useState(saved?.providerId ?? "auto");
  const [key, setKey] = useState("");
  const [model, setModel] = useState(saved?.model ?? "");
  const [remember, setRemember] = useState(saved?.remember ?? false);
  const [message, setMessage] = useState("");
  const detected = key ? providerForKey(key) : null;
  const chosen = providerId === "auto" ? detected : providerById(providerId) ?? null;
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!key.trim()) { setMessage("Paste a key first, or keep using demonstration mode."); return; }
    if (!chosen) { setMessage("This key is not recognized. Choose the provider it belongs to."); return; }
    setModelSettings({ providerId: chosen.id, model, key, remember });
    agentService.resetModel();
    setKey("");
    setMessage(`Saved. Ari now uses your model at ${hostOf(chosen.router)}.`);
  }
  function forget() {
    setModelSettings(null);
    agentService.resetModel();
    setKey("");
    setMessage("Your key was removed. Ari is back in demonstration mode.");
  }
  const active = saved ? resolvedProvider(saved) : null;
  return (
    <details className="model-box">
      <summary>AI model settings (optional)</summary>
      <p className="small" role="status">
        {active ? <>Using <strong>your own model</strong> at {hostOf(active.router)}.</> : <>Using <strong>demonstration mode</strong>: fixed rules, no language model.</>}
      </p>
      <form onSubmit={onSubmit} className="model-form">
        <div className="field">
          <label htmlFor={`${id}-provider`}>Provider</label>
          <select id={`${id}-provider`} value={providerId} onChange={(e) => setProviderId(e.target.value)}>
            <option value="auto">Detect from my key</option>
            {PROVIDERS.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor={`${id}-key`}>API key</label>
          <input id={`${id}-key`} type="password" autoComplete="off" spellCheck={false} value={key} onChange={(e) => { setKey(e.target.value); setMessage(""); }} placeholder={saved ? "A key is saved. Paste a new one to replace it." : "Paste your key"} data-agent-check="key" aria-describedby={`${id}-consent`} />
        </div>
        <div className="field">
          <label htmlFor={`${id}-model`}>Model <span className="muted">(optional)</span></label>
          <input id={`${id}-model`} type="text" value={model} onChange={(e) => setModel(e.target.value)} placeholder={chosen?.model || "The provider's default"} autoComplete="off" />
        </div>
        <label className="check-line small"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> <span>Remember this key on this device</span></label>
        <p id={`${id}-consent`} className="small muted">
          Saving your key means you agree that what you type to Ari, and the results the agents pass to the model, are sent to {chosen ? hostOf(chosen.router) : "the provider you choose"}.
          Your key goes only to that provider. AccessChain has no server, so it never receives your key. Without it, journey results are still computed by fixed rules, never by a model.
          {remember ? " It will stay in this browser's storage until you remove it." : " It is kept only until you close this tab."}
        </p>
        <div className="btn-row">
          <button type="submit" className="btn small" data-agent-check="key-save">Save key and use my model</button>
          {saved && <button type="button" className="btn secondary small" onClick={forget}>Remove my key</button>}
        </div>
        {message && <p className="small" role="status">{message}</p>}
      </form>
    </details>
  );
}
