import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { AriState } from "../components/Ari";

export interface ChatEntry {
  id: number;
  role: "user" | "ari";
  text: string;
  modeLabel?: string;
  trace?: Array<{ seq: number; kind: string; label: string; status: string; durationMs?: number; detail?: string }>;
}

interface Ctx {
  panelOpen: boolean;
  openPanel: (context?: string) => void;
  closePanel: () => void;
  context: string;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  error: string | null;
  setError: (error: string | null) => void;
  /** Reactions from page content, such as the landing demo, that override the idle face. */
  pageState: AriState | null;
  setPageState: (state: AriState | null) => void;
  log: ChatEntry[];
  addEntry: (entry: Omit<ChatEntry, "id">) => void;
  clearLog: () => void;
}

const AriContext = createContext<Ctx | null>(null);

export function AriProvider({ children }: { children: ReactNode }) {
  const [panelOpen, setPanelOpen] = useState(false);
  const [context, setContext] = useState("Browsing AccessChain");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageState, setPageState] = useState<AriState | null>(null);
  const [log, setLog] = useState<ChatEntry[]>([]);
  const openPanel = useCallback((next?: string) => {
    if (next) setContext(next);
    setPanelOpen(true);
  }, []);
  const value = useMemo<Ctx>(
    () => ({
      panelOpen, openPanel, closePanel: () => setPanelOpen(false), context, busy, setBusy, error, setError, pageState, setPageState, log,
      addEntry: (entry) => setLog((l) => [...l, { ...entry, id: l.length + 1 }]),
      clearLog: () => setLog([]),
    }),
    [panelOpen, openPanel, context, busy, error, pageState, log],
  );
  return <AriContext.Provider value={value}>{children}</AriContext.Provider>;
}

export function useAri(): Ctx {
  const ctx = useContext(AriContext);
  if (!ctx) throw new Error("useAri must be used inside AriProvider");
  return ctx;
}
