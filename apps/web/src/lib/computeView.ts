import type { Assessment, CandidateResult, EntranceChoice, Observation } from "@accesschain/core";
import type { EntrancesBundle, FixtureBundle, FixtureJourney, VenueEntranceData } from "../data/fixtureTypes";
import type { Draft } from "../state/planner";
import { alternativesOf, compareEntries, evaluateEntry, findEntry, requirementsFromDraft, travelerSource } from "./assess";
import { arrivalFrom, composeWithEntrance, entranceChoice, syntheticClosure, type Arrival } from "./entrances";

export interface LiveState {
  observations: Observation[];
  at: string;
}

export interface ComputedView {
  bundle: FixtureBundle;
  entry: FixtureJourney;
  alternatives: FixtureJourney[];
  assessment: Assessment;
  comparison: CandidateResult[];
  mode: "saved" | "rechecked";
  asOf: string;
  entrance: { venue: VenueEntranceData; choice: EntranceChoice; arrival: Arrival; entrances: EntrancesBundle } | null;
}

export type ComputeResult = { status: "ready"; view: ComputedView } | { status: "unsupported"; reason: string };

export interface ComputeInput {
  bundle: FixtureBundle;
  entrances: EntrancesBundle;
  draft: Draft;
  live: LiveState | null;
  selfAttested: boolean;
  arrivalTime: string;
  closureFor: string | null;
}

/**
 * The whole assessment of a journey as a pure function of the saved evidence, the traveler's request,
 * and an optional live reading. The page and the saved-journey recheck both use it, so they cannot disagree.
 */
export function computeView(input: ComputeInput): ComputeResult {
  const { bundle, entrances, draft, live, selfAttested, arrivalTime, closureFor } = input;
  const entry = findEntry(bundle, draft.originId, draft.destinationId);
  if (!entry) {
    return { status: "unsupported", reason: draft.originId && draft.destinationId ? "No saved evidence exists for this pair of places yet." : "Typed places cannot be assessed. Choose places from the lists." };
  }
  const opts = { now: live?.at ?? bundle.capturedAt, extraObservations: live?.observations ?? [], selfAttested };
  const venue = entrances.venues[entry.destinationId];
  let entries = [entry, ...alternativesOf(bundle, entry.id)];
  let entrance: ComputedView["entrance"] = null;
  if (venue) {
    const arrival = arrivalFrom(draft, arrivalTime);
    const extra = closureFor ? [syntheticClosure(venue, closureFor, opts.now)] : [];
    const choice = entranceChoice(venue, [...bundle.sources, travelerSource()], requirementsFromDraft(draft), arrival, opts.now, extra, draft.avoidEntranceKinds);
    entries = entries.map((e) => composeWithEntrance(e, venue, choice, arrival, opts.now, extra));
    entrance = { venue, choice, arrival, entrances };
  }
  const [composed, ...alts] = entries as [FixtureJourney, ...FixtureJourney[]];
  const withEnt = Boolean(venue);
  const assessment = evaluateEntry(bundle, composed, draft, opts, withEnt);
  const comparison = compareEntries(bundle, [composed, ...alts], composed.id, draft, opts, withEnt);
  return { status: "ready", view: { bundle, entry: composed, alternatives: alts, assessment, comparison, mode: live ? "rechecked" : "saved", asOf: opts.now, entrance } };
}
