import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Coverage } from "../data/types";
import { publicUrl } from "../lib/base";

type State = { status: "loading" } | { status: "ready"; coverage: Coverage } | { status: "error"; message: string };
const CoverageContext = createContext<State>({ status: "loading" });

export function CoverageProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    fetch(publicUrl("data/coverage.json"), { credentials: "omit" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json() as Promise<Coverage>;
      })
      .then((coverage) => !cancelled && setState({ status: "ready", coverage }))
      .catch((e: unknown) => !cancelled && setState({ status: "error", message: e instanceof Error ? e.message : String(e) }));
    return () => {
      cancelled = true;
    };
  }, []);
  return <CoverageContext.Provider value={state}>{children}</CoverageContext.Provider>;
}

export function useCoverage(): State {
  return useContext(CoverageContext);
}
