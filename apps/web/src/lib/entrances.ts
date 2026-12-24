import { assessEntrances, entranceSegmentId, openingObservations, type Entrance, type EntranceChoice, type Observation, type Requirement, type Source } from "@accesschain/core";
import type { FixtureJourney, VenueEntranceData } from "../data/fixtureTypes";
import type { Draft } from "../state/planner";

export const OPEN_REQ: Requirement = { id: "open_at_arrival", kind: "open_at_arrival", level: "essential" };

export interface Arrival {
  day: number;
  time: string;
}

/** Day of week and clock time of the planned arrival, from the form's departure date and the chosen arrival time. */
export function arrivalFrom(draft: Draft, arrivalTime: string): Arrival {
  const date = draft.departAt.includes("T") ? draft.departAt.split("T")[0]! : "";
  const d = date ? new Date(`${date}T12:00:00`) : new Date();
  return { day: d.getDay(), time: arrivalTime };
}

export function defaultArrivalTime(draft: Draft): string {
  return draft.departAt.includes("T") ? draft.departAt.split("T")[1]!.slice(0, 5) : "10:00";
}

/** An illustrative closure notice. It is synthetic data and is labeled that way wherever it is shown. */
export function syntheticClosure(venue: VenueEntranceData, entranceId: string, nowIso: string): Observation {
  return {
    id: `synthetic.closure.${entranceId}`, segmentId: entranceSegmentId(entranceId, "entrance"), requirement: "open_at_arrival", finding: "barrier", basis: "positive_statement",
    evidenceKind: "closure_notice", claim: `Illustrative scenario: ${venue.entrances.find((e) => e.id === entranceId)?.name ?? entranceId} is closed today for maintenance. This notice is invented to show how a closure changes the assessment.`,
    sourceId: "synthetic-scenario", provenance: "synthetic", retrievedAt: nowIso, scope: "entrance", feature: "closure",
  };
}

export const SYNTHETIC_SOURCE: Source = { id: "synthetic-scenario", name: "Illustrative scenario (not a real notice)", url: "https://github.com/Sunji2468/AccessChain", authority: "derived" };

export function entranceChoice(venue: VenueEntranceData, sources: Source[], requirements: Requirement[], arrival: Arrival, now: string, extra: Observation[], excludeKinds: Entrance["kind"][] = []): EntranceChoice {
  return assessEntrances({ entrances: venue.entrances, observations: [...venue.observations, ...extra], sources: [...sources, SYNTHETIC_SOURCE], requirements, arrival, now, excludeKinds });
}

/**
 * Builds the journey that results from using the best documented entrance. The entrance's own evidence
 * stands in for the building-level destination evidence, so a building's accessibility designation never
 * decides the journey on its own.
 */
export function composeWithEntrance(entry: FixtureJourney, venue: VenueEntranceData, choice: EntranceChoice, arrival: Arrival, now: string, extra: Observation[]): FixtureJourney {
  const chosenId = choice.recommendedId ?? choice.ranked[0]?.entranceId;
  const entrance = venue.entrances.find((e) => e.id === chosenId) as Entrance | undefined;
  if (!entrance) return entry;
  const prefix = `ent.${entrance.id}.`;
  const mapped: Observation[] = [...venue.observations, ...extra]
    .filter((o) => o.segmentId.startsWith(prefix))
    .map((o) => ({ ...o, id: `${o.id}@${entry.id}`, segmentId: o.segmentId.endsWith(".approach") ? "walk" : "dest" }));
  const hours = openingObservations(entrance, "dest", arrival, now).map((o) => ({ ...o, id: `${o.id}@${entry.id}` }));
  const kept = entry.observations.filter((o) => o.segmentId !== "dest" && o.segmentId !== "walk");
  const segments = (entry.journey.segments as Array<{ id: string; label?: string }>).map((s) =>
    s.id === "dest" ? { ...s, label: `${entrance.name}` } : s.id === "walk" ? { ...s, label: `Walk from the station to ${entrance.name}` } : s,
  );
  return {
    ...entry,
    journey: { ...entry.journey, segments } as FixtureJourney["journey"],
    observations: [...kept, ...mapped, ...hours],
    segmentMeta: { ...entry.segmentMeta, dest: { ...entry.segmentMeta["dest"], note: entrance.description }, walk: { note: "The path from the station to the entrance is documented only where an item below says so. No route is drawn or assumed." } },
  };
}
