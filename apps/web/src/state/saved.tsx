import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Observation, Source } from "@accesschain/core";
import type { EntranceKind } from "../data/types";
import { travelerSource } from "../lib/assess";
import { computeView, type ComputedView } from "../lib/computeView";
import { readLiveEquipment } from "../lib/live";
import { buildSnapshot, diffSnapshots, type Snapshot, type SnapshotDiff } from "../lib/snapshot";
import { useFixtures } from "./fixtures";
import { emptyDraft, type Draft, type RequirementDraft } from "./planner";
import { sanitizeRequirements } from "./profiles";

/**
 * Saved journeys live in this browser only. A saved request holds place ids from the supported lists, times,
 * and chosen needs. It never holds a typed address, a name or a diagnosis.
 */
export interface SavedRequest {
  originId: string;
  destinationId: string;
  departAt: string;
  returnAt: string;
  arrivalTime: string;
  requirements: RequirementDraft[];
  avoidEntranceKinds: EntranceKind[];
}
export interface SavedJourney {
  id: string;
  name: string;
  group: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  request: SavedRequest;
  /** Newest first. */
  snapshots: Snapshot[];
  lastDiff: SnapshotDiff | null;
}
interface Stored {
  version: 1;
  journeys: SavedJourney[];
  places: string[];
}

export const JOURNEYS_KEY = "accesschain.journeys.v1";
const MAX_JOURNEYS = 20;
const MAX_SNAPSHOTS = 4;
const EMPTY: Stored = { version: 1, journeys: [], places: [] };

export function loadSaved(storage: Pick<Storage, "getItem"> = localStorage): Stored {
  try {
    const raw = storage.getItem(JOURNEYS_KEY);
    if (!raw) return EMPTY;
    const p = JSON.parse(raw) as Stored;
    if (p.version !== 1 || !Array.isArray(p.journeys)) return EMPTY;
    return { version: 1, journeys: p.journeys.filter((j) => j && typeof j.id === "string" && Array.isArray(j.snapshots) && j.snapshots.length > 0), places: Array.isArray(p.places) ? p.places.filter((x) => typeof x === "string") : [] };
  } catch {
    return EMPTY;
  }
}

export function requestFromDraft(draft: Draft, arrivalTime: string): SavedRequest {
  return { originId: draft.originId, destinationId: draft.destinationId, departAt: draft.departAt, returnAt: draft.returnAt, arrivalTime, requirements: sanitizeRequirements(draft.requirements), avoidEntranceKinds: [...draft.avoidEntranceKinds] };
}
export function draftFromRequest(r: SavedRequest): Draft {
  const base = emptyDraft();
  return { ...base, originId: r.originId, destinationId: r.destinationId, departAt: r.departAt, returnAt: r.returnAt, avoidEntranceKinds: [...r.avoidEntranceKinds], requirements: base.requirements.map((b) => ({ ...b, ...(r.requirements.find((x) => x.kind === b.kind) ?? {}) })) };
}

interface Ctx {
  journeys: SavedJourney[];
  places: string[];
  error: string | null;
  save: (input: { name: string; group: string; request: SavedRequest; view: ComputedView; observations: Map<string, Observation>; sources: Map<string, Source>; at: string; liveEvents: Parameters<typeof buildSnapshot>[4] }) => SavedJourney | null;
  updateSnapshot: (id: string, view: ComputedView, observations: Map<string, Observation>, sources: Map<string, Source>, at: string, liveEvents: Parameters<typeof buildSnapshot>[4]) => SnapshotDiff | null;
  recheck: (id: string) => Promise<SnapshotDiff | null>;
  rechecking: string | null;
  rename: (id: string, name: string) => void;
  setGroup: (id: string, group: string) => void;
  togglePin: (id: string) => void;
  remove: (id: string) => void;
  togglePlace: (venueId: string) => void;
  clear: () => void;
}
const SavedContext = createContext<Ctx | null>(null);

export function SavedProvider({ children }: { children: ReactNode }) {
  const fixtures = useFixtures();
  const [state, setState] = useState<Stored>(loadSaved);
  const [error, setError] = useState<string | null>(null);
  const [rechecking, setRechecking] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (state.journeys.length === 0 && state.places.length === 0) localStorage.removeItem(JOURNEYS_KEY);
      else localStorage.setItem(JOURNEYS_KEY, JSON.stringify(state));
      setError(null);
    } catch {
      setError("This browser would not store your saved journeys (storage is full or blocked). They will last until you close the page.");
    }
  }, [state]);

  const save = useCallback<Ctx["save"]>(({ name, group, request, view, observations, sources, at, liveEvents }) => {
    if (state.journeys.length >= MAX_JOURNEYS) {
      setError(`You can keep ${MAX_JOURNEYS} saved journeys. Delete one to save another.`);
      return null;
    }
    const snap = buildSnapshot(view, observations, sources, at, liveEvents);
    const journey: SavedJourney = { id: `j-${Date.now().toString(36)}`, name: name.trim().slice(0, 80) || "My journey", group: group.trim().slice(0, 40), pinned: false, createdAt: at, updatedAt: at, request, snapshots: [snap], lastDiff: null };
    setState((s) => ({ ...s, journeys: [journey, ...s.journeys] }));
    return journey;
  }, [state.journeys.length]);

  const patch = useCallback((id: string, fn: (j: SavedJourney) => SavedJourney) => setState((s) => ({ ...s, journeys: s.journeys.map((j) => (j.id === id ? fn(j) : j)) })), []);

  const updateSnapshot = useCallback<Ctx["updateSnapshot"]>((id, view, observations, sources, at, liveEvents) => {
    const j = state.journeys.find((x) => x.id === id);
    if (!j) return null;
    const next = buildSnapshot(view, observations, sources, at, liveEvents);
    const diff = diffSnapshots(j.snapshots[0]!, next);
    patch(id, (x) => ({ ...x, updatedAt: at, snapshots: [next, ...x.snapshots].slice(0, MAX_SNAPSHOTS), lastDiff: diff }));
    return diff;
  }, [state.journeys, patch]);

  const recheck = useCallback<Ctx["recheck"]>(async (id) => {
    const j = state.journeys.find((x) => x.id === id);
    if (!j || fixtures.status !== "ready") return null;
    setRechecking(id);
    try {
      const draft = draftFromRequest(j.request);
      const base = { bundle: fixtures.bundle, entrances: fixtures.entrances, draft, selfAttested: false, arrivalTime: j.request.arrivalTime, closureFor: null };
      const first = computeView({ ...base, live: null });
      if (first.status !== "ready") {
        setError(first.reason);
        return null;
      }
      const read = await readLiveEquipment([first.view.entry, ...first.view.alternatives]);
      const at = read.events[0]?.at ?? new Date().toISOString();
      const live = { observations: read.observations, at };
      const res = computeView({ ...base, live });
      if (res.status !== "ready") return null;
      const obs = new Map<string, Observation>();
      for (const o of res.view.entry.observations) obs.set(o.id, o);
      for (const o of live.observations) obs.set(o.id, o);
      const sources = new Map<string, Source>([...fixtures.bundle.sources, travelerSource()].map((s) => [s.id, s]));
      const snap = buildSnapshot(res.view, obs, sources, at, read.events);
      const diff = diffSnapshots(j.snapshots[0]!, snap);
      patch(id, (x) => ({ ...x, updatedAt: at, snapshots: [snap, ...x.snapshots].slice(0, MAX_SNAPSHOTS), lastDiff: diff }));
      return diff;
    } finally {
      setRechecking(null);
    }
  }, [state.journeys, fixtures, patch]);

  const value = useMemo<Ctx>(
    () => ({
      journeys: state.journeys, places: state.places, error, save, updateSnapshot, recheck, rechecking,
      rename: (id, name) => patch(id, (j) => ({ ...j, name: name.trim().slice(0, 80) || j.name })),
      setGroup: (id, group) => patch(id, (j) => ({ ...j, group: group.trim().slice(0, 40) })),
      togglePin: (id) => patch(id, (j) => ({ ...j, pinned: !j.pinned })),
      remove: (id) => setState((s) => ({ ...s, journeys: s.journeys.filter((j) => j.id !== id) })),
      togglePlace: (venueId) => setState((s) => ({ ...s, places: s.places.includes(venueId) ? s.places.filter((p) => p !== venueId) : [...s.places, venueId] })),
      clear: () => setState(EMPTY),
    }),
    [state, error, save, updateSnapshot, recheck, rechecking, patch],
  );
  return <SavedContext.Provider value={value}>{children}</SavedContext.Provider>;
}

export function useSaved(): Ctx {
  const ctx = useContext(SavedContext);
  if (!ctx) throw new Error("useSaved must be used inside SavedProvider");
  return ctx;
}
