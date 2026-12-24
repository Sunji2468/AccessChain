import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { FixtureBundle } from "../data/fixtureTypes";
import { publicUrl } from "../lib/base";

type State = { status: "loading" } | { status: "ready"; bundle: FixtureBundle } | { status: "error"; message: string };
const Ctx = createContext<State>({ status: "loading" });

/** Loads the saved evidence snapshot. If it cannot load, nothing is assessed and the page says so. */
export function FixturesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: "loading" });
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const latest = await fetch(publicUrl("data/fixtures/latest.json"), { credentials: "omit" });
      if (!latest.ok) throw new Error(`latest.json: HTTP ${latest.status}`);
      const { path } = (await latest.json()) as { path: string };
      const response = await fetch(publicUrl(`data/fixtures/${path}`), { credentials: "omit" });
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return (await response.json()) as FixtureBundle;
    })()
      .then((bundle) => !cancelled && setState({ status: "ready", bundle }))
      .catch((e: unknown) => !cancelled && setState({ status: "error", message: e instanceof Error ? e.message : String(e) }));
    return () => {
      cancelled = true;
    };
  }, []);
  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export function useFixtures(): State {
  return useContext(Ctx);
}
