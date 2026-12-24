import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { diffAssessments, type Assessment, type AssessmentDiff, type CandidateResult, type Observation, type Source } from "@accesschain/core";
import type { EntranceChoice } from "@accesschain/core";
import type { EntrancesBundle, FixtureBundle, FixtureJourney, VenueEntranceData } from "../data/fixtureTypes";
import { setEntranceProvider } from "../agent/bridge";
import { arrivalFrom, composeWithEntrance, defaultArrivalTime, entranceChoice, syntheticClosure, type Arrival } from "../lib/entrances";
import { alternativesOf, compareEntries, evaluateEntry, findEntry, requirementsFromDraft, travelerSource } from "../lib/assess";
import { readLiveEquipment, type LiveEvent } from "../lib/live";
import { useFixtures } from "./fixtures";
import { usePlanner } from "./planner";

export type AssessmentView =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "unsupported"; reason: string }
  | {
      status: "ready";
      bundle: FixtureBundle;
      entry: FixtureJourney;
      alternatives: FixtureJourney[];
      assessment: Assessment;
      comparison: CandidateResult[];
      mode: "saved" | "rechecked";
      asOf: string;
      entrance: { venue: VenueEntranceData; choice: EntranceChoice; arrival: Arrival; entrances: EntrancesBundle } | null;
    };

interface Ctx {
  view: AssessmentView;
  selectedId: string | null;
  select: (id: string) => void;
  selfAttested: boolean;
  setSelfAttested: (value: boolean) => void;
  recheck: () => Promise<void>;
  rechecking: boolean;
  events: LiveEvent[];
  lastDiff: AssessmentDiff | null;
  announcement: string;
  liveObservations: Observation[];
  traveler: Source;
  arrivalTime: string;
  setArrivalTime: (time: string) => void;
  closureFor: string | null;
  toggleClosure: (entranceId: string) => void;
  selectedEntranceId: string | null;
  selectEntrance: (id: string | null) => void;
}

const AssessmentContext = createContext<Ctx | null>(null);

export function AssessmentProvider({ children }: { children: ReactNode }) {
  const fixtures = useFixtures();
  const { draft } = usePlanner();
  const [live, setLive] = useState<{ observations: Observation[]; at: string } | null>(null);
  const [selfAttested, setSelfAttested] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rechecking, setRechecking] = useState(false);
  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [lastDiff, setLastDiff] = useState<AssessmentDiff | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [arrivalOverride, setArrivalOverride] = useState<string | null>(null);
  const [closureFor, setClosureFor] = useState<string | null>(null);
  const [selectedEntranceId, setSelectedEntranceId] = useState<string | null>(null);
  const arrivalTime = arrivalOverride ?? defaultArrivalTime(draft);

  const route = `${draft.originId}>${draft.destinationId}`;
  // A different journey means different evidence, so a recheck of another journey no longer applies.
  useEffect(() => {
    setLive(null);
    setEvents([]);
    setLastDiff(null);
    setSelectedId(null);
    setArrivalOverride(null);
    setClosureFor(null);
    setSelectedEntranceId(null);
  }, [route]);

  const compute = useCallback(
    (liveState: { observations: Observation[]; at: string } | null, attested: boolean, arrivalClock: string = arrivalTime, closure: string | null = closureFor): AssessmentView => {
      if (fixtures.status === "loading") return { status: "loading" };
      if (fixtures.status === "error") return { status: "error", message: fixtures.message };
      const bundle = fixtures.bundle;
      const entry = findEntry(bundle, draft.originId, draft.destinationId);
      if (!entry) {
        return { status: "unsupported", reason: draft.originId && draft.destinationId ? "No saved evidence exists for this pair of places yet." : "Typed places cannot be assessed. Choose places from the lists." };
      }
      const opts = { now: liveState?.at ?? bundle.capturedAt, extraObservations: liveState?.observations ?? [], selfAttested: attested };
      const venue = fixtures.entrances.venues[entry.destinationId];
      let entries = [entry, ...alternativesOf(bundle, entry.id)];
      let entrance: Extract<AssessmentView, { status: "ready" }>["entrance"] = null;
      if (venue) {
        const arrival = arrivalFrom(draft, arrivalClock);
        const extra = closure ? [syntheticClosure(venue, closure, opts.now)] : [];
        const choice = entranceChoice(venue, [...bundle.sources, travelerSource()], requirementsFromDraft(draft), arrival, opts.now, extra, draft.avoidEntranceKinds);
        entries = entries.map((e) => composeWithEntrance(e, venue, choice, arrival, opts.now, extra));
        entrance = { venue, choice, arrival, entrances: fixtures.entrances };
      }
      const [composed, ...composedAlts] = entries as [FixtureJourney, ...FixtureJourney[]];
      const withEnt = Boolean(venue);
      const assessment = evaluateEntry(bundle, composed, draft, opts, withEnt);
      const comparison = compareEntries(bundle, [composed, ...composedAlts], composed.id, draft, opts, withEnt);
      return { status: "ready", bundle, entry: composed, alternatives: composedAlts, assessment, comparison, mode: liveState ? "rechecked" : "saved", asOf: opts.now, entrance };
    },
    [fixtures, draft, arrivalTime, closureFor],
  );

  const view = useMemo(() => compute(live, selfAttested), [compute, live, selfAttested]);

  // Lets the Entrance Agent read the same assessment the page shows. Nothing is recomputed differently for agents.
  useEffect(() => {
    if (view.status !== "ready" || !view.entrance) {
      setEntranceProvider(null);
      return;
    }
    const { entrance } = view;
    setEntranceProvider((venueId) => {
      const data = entrance.entrances.venues[venueId ?? entrance.venue.venueId];
      if (!data) return null;
      const choice = data.venueId === entrance.venue.venueId ? entrance.choice : entranceChoice(data, [...view.bundle.sources, travelerSource()], requirementsFromDraft(draft), entrance.arrival, view.asOf, [], draft.avoidEntranceKinds);
      return { data, choice, arrival: entrance.arrival, asOf: view.asOf, sources: view.bundle.sources };
    });
    return () => setEntranceProvider(null);
  }, [view, draft]);

  useEffect(() => {
    if (view.status !== "ready") return;
    const ids = new Set(view.assessment.segments.map((s) => s.segmentId));
    if (!selectedId || !ids.has(selectedId)) {
      const order = ["barrier", "conflicting", "outdated", "unavailable", "unverified", "supported"] as const;
      const worst = order.map((c) => view.assessment.segments.find((s) => s.condition === c)).find(Boolean);
      setSelectedId((worst ?? view.assessment.segments[0])?.segmentId ?? null);
    }
  }, [view, selectedId]);

  const recheck = useCallback(async () => {
    if (view.status !== "ready") return;
    const before = view.assessment;
    setRechecking(true);
    setAnnouncement("Rechecking the MTA outage feed.");
    try {
      const result = await readLiveEquipment([view.entry, ...view.alternatives]);
      const at = result.events[0]?.at ?? new Date().toISOString();
      setEvents((prev) => [...prev, ...result.events]);
      const next = { observations: result.observations, at };
      const after = compute(next, selfAttested);
      setLive(next);
      if (after.status === "ready") {
        const diff = diffAssessments(before, after.assessment);
        setLastDiff(diff);
        setAnnouncement(
          !result.ok
            ? "The outage feed could not be read. Equipment status is now marked unavailable. No replacement data was used."
            : diff.changes.length === 0
              ? "Rechecked. No segment changed."
              : `Rechecked. ${diff.changes.length} segment${diff.changes.length === 1 ? "" : "s"} changed: ${diff.changes.map((c) => `${c.label} is now ${c.to}`).join("; ")}.`,
        );
      }
    } finally {
      setRechecking(false);
    }
  }, [view, compute, selfAttested]);

  const value = useMemo<Ctx>(
    () => ({ view, selectedId, select: setSelectedId, selfAttested, setSelfAttested, recheck, rechecking, events, lastDiff, announcement, liveObservations: live?.observations ?? [], traveler: travelerSource(), arrivalTime, setArrivalTime: setArrivalOverride, closureFor, toggleClosure: (id: string) => setClosureFor((c) => (c === id ? null : id)), selectedEntranceId, selectEntrance: setSelectedEntranceId }),
    [view, selectedId, selfAttested, recheck, rechecking, events, lastDiff, announcement, live, arrivalTime, closureFor, selectedEntranceId],
  );
  return <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>;
}

export function useAssessment(): Ctx {
  const ctx = useContext(AssessmentContext);
  if (!ctx) throw new Error("useAssessment must be used inside AssessmentProvider");
  return ctx;
}
