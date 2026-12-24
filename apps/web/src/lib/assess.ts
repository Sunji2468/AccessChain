import { assessJourney, compareCandidates, type Assessment, type CandidateResult, type JourneyInput, type Observation, type Requirement, type Source } from "@accesschain/core";
import type { FixtureBundle, FixtureJourney } from "../data/fixtureTypes";
import type { Draft } from "../state/planner";

export const TRAVELER_SOURCE_ID = "traveler";
import { SYNTHETIC_SOURCE as SYNTH } from "./entrances";

export function requirementsFromDraft(draft: Draft, withEntrance = false): Requirement[] {
  const list: Requirement[] = draft.requirements
    .filter((r) => r.included)
    .map((r) => ({
      id: r.kind,
      kind: r.kind,
      level: r.level,
      ...(r.kind === "max_walk" ? { params: { maxMeters: Math.max(1, Number(r.maxMeters) || 0) } } : {}),
      ...(r.kind === "door_width" ? { params: { minMillimeters: Math.max(1, Number(r.minMillimeters) || 815) } } : {}),
    }));
  return withEntrance ? [...list, { id: "open_at_arrival", kind: "open_at_arrival", level: "essential" }] : list;
}

/** Drops return segments when no return was asked for, and the facilities segment when no facility need was chosen. */
export function segmentsFor(entry: FixtureJourney, draft: Draft): JourneyInput {
  const wantsReturn = Boolean(draft.returnAt);
  const needsFacilities = draft.requirements.some((r) => r.included && (r.kind === "accessible_restroom" || r.kind === "rest_opportunity"));
  const segments = (entry.journey.segments ?? []).filter((s) => (wantsReturn || s.direction !== "return") && (needsFacilities || s.kind !== "destination_facilities"));
  return { ...entry.journey, segments, returnRequested: wantsReturn };
}

export interface EvaluateOptions {
  now: string;
  extraObservations: Observation[];
  selfAttested: boolean;
}

export function travelerSource(): Source {
  return { id: TRAVELER_SOURCE_ID, name: "You (confirmed on this page)", url: "https://github.com/Sunji2468/AccessChain", authority: "self_attested" };
}

export function observationsFor(entry: FixtureJourney, journey: JourneyInput, opts: EvaluateOptions): Observation[] {
  const ids = new Set(journey.segments.map((s) => (s as { id: string }).id));
  const own = entry.observations.filter((o) => ids.has(o.segmentId));
  const extra = opts.extraObservations.filter((o) => ids.has(o.segmentId));
  const self: Observation[] = opts.selfAttested
    ? [{ id: "self.dep", segmentId: "dep", requirement: "step_free", finding: "supported", basis: "positive_statement", evidenceKind: "user_report", claim: "You confirmed that the way out of your home has no stairs.", sourceId: TRAVELER_SOURCE_ID, provenance: "live", retrievedAt: opts.now }]
    : [];
  return [...own, ...extra, ...self];
}

export function evaluateEntry(bundle: FixtureBundle, entry: FixtureJourney, draft: Draft, opts: EvaluateOptions, withEntrance = false): Assessment {
  const journey = segmentsFor(entry, draft);
  return assessJourney({
    journey,
    requirements: requirementsFromDraft(draft, withEntrance),
    observations: observationsFor(entry, journey, opts),
    sources: [...bundle.sources, travelerSource(), SYNTH],
    now: opts.now,
  });
}

export function compareEntries(bundle: FixtureBundle, entries: FixtureJourney[], baselineId: string, draft: Draft, opts: EvaluateOptions, withEntrance = false): CandidateResult[] {
  return compareCandidates({
    candidates: entries.map((e) => {
      const journey = segmentsFor(e, draft);
      return { journey, observations: observationsFor(e, journey, opts) };
    }),
    requirements: requirementsFromDraft(draft, withEntrance),
    sources: [...bundle.sources, travelerSource(), SYNTH],
    now: opts.now,
    baselineId,
  });
}

export function findEntry(bundle: FixtureBundle, originId: string, destinationId: string): FixtureJourney | undefined {
  return bundle.journeys.find((j) => !j.alternativeOf && j.originId === originId && j.destinationId === destinationId);
}
export function alternativesOf(bundle: FixtureBundle, id: string): FixtureJourney[] {
  return bundle.journeys.filter((j) => j.alternativeOf === id);
}
