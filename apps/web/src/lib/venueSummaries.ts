import type { EntranceChoice } from "@accesschain/core";
import type { EntrancesBundle, FixtureBundle } from "../data/fixtureTypes";
import type { Draft } from "../state/planner";
import { requirementsFromDraft, travelerSource } from "./assess";
import { arrivalFrom, entranceChoice } from "./entrances";
import { venueStatus, type VenueStatus } from "./venueStatus";

export interface VenueSummary {
  venueId: string;
  label: string;
  status: VenueStatus;
  choice: EntranceChoice;
  center: { lat: number; lon: number } | null;
  sourceCount: number;
}

/** Every covered venue, judged against the traveler's needs from the saved snapshot. */
export function computeVenueSummaries(bundle: FixtureBundle, entrances: EntrancesBundle, draft: Draft, arrivalTime: string): VenueSummary[] {
  const arrival = arrivalFrom(draft, arrivalTime);
  const reqs = requirementsFromDraft(draft);
  return Object.values(entrances.venues).map((v) => {
    const choice = entranceChoice(v, [...bundle.sources, travelerSource()], reqs, arrival, bundle.capturedAt, [], draft.avoidEntranceKinds);
    return { venueId: v.venueId, label: v.label, status: venueStatus(choice), choice, center: v.record.venue.center ?? null, sourceCount: v.record.sources.length };
  });
}
