import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { diffAssessments, type Assessment, type AssessmentDiff, type CandidateResult, type Observation, type Source } from "@accesschain/core";
import type { FixtureBundle, FixtureJourney } from "../data/fixtureTypes";
import { alternativesOf, compareEntries, evaluateEntry, findEntry, travelerSource } from "../lib/assess";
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

  const route = `${draft.originId}>${draft.destinationId}`;
  // A different journey means different evidence, so a recheck of another journey no longer applies.
  useEffect(() => {
    setLive(null);
    setEvents([]);
    setLastDiff(null);
    setSelectedId(null);
  }, [route]);

  const compute = useCallback(
    (liveState: { observations: Observation[]; at: string } | null, attested: boolean): AssessmentView => {
      if (fixtures.status === "loading") return { status: "loading" };
      if (fixtures.status === "error") return { status: "error", message: fixtures.message };
      const bundle = fixtures.bundle;
      const entry = findEntry(bundle, draft.originId, draft.destinationId);
      if (!entry) {
        return { status: "unsupported", reason: draft.originId && draft.destinationId ? "No saved evidence exists for this pair of places yet." : "Typed places cannot be assessed. Choose places from the lists." };
      }
      const alternatives = alternativesOf(bundle, entry.id);
      const opts = { now: liveState?.at ?? bundle.capturedAt, extraObservations: liveState?.observations ?? [], selfAttested: attested };
      const assessment = evaluateEntry(bundle, entry, draft, opts);
      const comparison = compareEntries(bundle, [entry, ...alternatives], entry.id, draft, opts);
      return { status: "ready", bundle, entry, alternatives, assessment, comparison, mode: liveState ? "rechecked" : "saved", asOf: opts.now };
    },
    [fixtures, draft],
  );

  const view = useMemo(() => compute(live, selfAttested), [compute, live, selfAttested]);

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
    () => ({ view, selectedId, select: setSelectedId, selfAttested, setSelfAttested, recheck, rechecking, events, lastDiff, announcement, liveObservations: live?.observations ?? [], traveler: travelerSource() }),
    [view, selectedId, selfAttested, recheck, rechecking, events, lastDiff, announcement, live],
  );
  return <AssessmentContext.Provider value={value}>{children}</AssessmentContext.Provider>;
}

export function useAssessment(): Ctx {
  const ctx = useContext(AssessmentContext);
  if (!ctx) throw new Error("useAssessment must be used inside AssessmentProvider");
  return ctx;
}
