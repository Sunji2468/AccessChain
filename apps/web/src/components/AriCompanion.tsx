import { useEffect } from "react";
import { usePlanner } from "../state/planner";
import { useAri } from "../state/ari";
import { useSettings } from "../state/settings";
import { Ari, ARI_DESCRIPTION, type AriState } from "./Ari";

/**
 * Ari's state comes from application state: a runtime run in progress, a runtime failure,
 * a proposal waiting for the visitor's confirmation, or a reaction set by the page content.
 */
export function useAriState(base: AriState = "idle"): AriState {
  const { busy, error, pageState } = useAri();
  const { proposal } = usePlanner();
  if (busy) return "checking";
  if (error) return "uncertain";
  if (proposal) return "confirm";
  return pageState ?? base;
}

/** Ari as a contextual companion in the page flow. It never floats over content. */
export function AriCompanion({ context, message, base = "idle", size = 124, compact = false }: { context: string; message: string; base?: AriState; size?: number; compact?: boolean }) {
  const { settings, update } = useSettings();
  const { openPanel } = useAri();
  const state = useAriState(base);

  // A reaction set by this page should not outlive it.
  const { setPageState } = useAri();
  useEffect(() => () => setPageState(null), [setPageState]);

  if (settings.ari === "off") return null;
  if (settings.ari === "minimized") {
    return (
      <button type="button" className="ari-chip" onClick={() => openPanel(context)} aria-label="Open Ari assistance">
        <Ari state={state} size={26} />
        <span>Ari</span>
      </button>
    );
  }
  return (
    <aside className={`ari-companion${compact ? " compact" : ""}`} aria-label="Ari, your travel companion">
      <button type="button" className="ari-figure" onClick={() => openPanel(context)} aria-label={`Open Ari assistance. ${ARI_DESCRIPTION[state]}.`}>
        <Ari state={state} size={size} />
      </button>
      <div className="ari-say">
        <p role="status">{message}</p>
        <div className="btn-row">
          <button type="button" className="btn secondary small" onClick={() => openPanel(context)}>Ask Ari</button>
          <button type="button" className="btn quiet small" onClick={() => update({ ari: "minimized" })}>Minimize Ari</button>
        </div>
      </div>
    </aside>
  );
}
