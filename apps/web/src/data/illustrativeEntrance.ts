import { assessEntrances, entranceSegmentId, type Entrance, type EntranceChoice, type Observation, type Requirement, type Source } from "@accesschain/core";

/**
 * A fictional museum used only on the landing page to show how entrance-level assessment works.
 * Every record here is invented and labeled "illustrative" wherever it is shown.
 */
export const DEMO_NOW = "2026-03-10T12:00:00.000Z";
const at = (m: number) => new Date(new Date(DEMO_NOW).getTime() - m * 60_000).toISOString();

export const DEMO_SOURCES: Source[] = [
  { id: "demo-venue", name: "Illustrative venue accessibility page", url: "https://example.org/illustrative/venue", authority: "official" },
  { id: "demo-notice", name: "Illustrative closure notice", url: "https://example.org/illustrative/notices", authority: "official" },
];
export const DEMO_REQUIREMENTS: Requirement[] = [{ id: "step", kind: "step_free", level: "essential" }];

export const DEMO_ENTRANCES: Entrance[] = [
  { id: "main", venueId: "demo", name: "Main entrance", kind: "main", description: "The grand front steps." },
  { id: "east", venueId: "demo", name: "East entrance", kind: "secondary", description: "A ramp beside the garden.", openingWindows: [{ days: [0, 1, 2, 3, 4, 5, 6], from: "09:00", to: "17:00" }], hoursCoverage: "complete", hoursSourceId: "demo-venue", hoursRetrievedAt: at(60) },
  { id: "north", venueId: "demo", name: "North entrance", kind: "secondary", description: "A side door beside the loading bay." },
];

let n = 0;
const o = (entrance: string, part: "entrance" | "approach", patch: Partial<Observation>): Observation => ({
  id: `d${++n}`, segmentId: entranceSegmentId(entrance, part), requirement: "step_free", finding: "supported", basis: "positive_statement",
  evidenceKind: "venue_statement", sourceId: "demo-venue", provenance: "synthetic", retrievedAt: at(30), scope: "entrance", claim: "", ...patch,
});

const BASE: Observation[] = [
  o("main", "entrance", { finding: "barrier", claim: "Main entrance has three steps and no ramp." }),
  o("east", "entrance", { claim: "East entrance has a ramp." }),
  o("east", "approach", { claim: "A step-free path from the tram stop to the east entrance is documented." }),
  o("north", "entrance", { claim: "North entrance has a level threshold." }),
  o("north", "entrance", { requirement: "independent_entry", finding: "barrier", feature: "intercom", claim: "Staff must open the door. Ring the intercom and wait." }),
];

export function runEntranceDemo(closeEast: boolean, arrivalTime = "11:00"): EntranceChoice {
  const closure: Observation[] = closeEast ? [o("east", "entrance", { requirement: "open_at_arrival", finding: "barrier", evidenceKind: "closure_notice", sourceId: "demo-notice", feature: "closure", claim: "East entrance closed today for repairs.", retrievedAt: at(5) })] : [];
  return assessEntrances({
    entrances: DEMO_ENTRANCES,
    observations: [...BASE, ...closure],
    sources: DEMO_SOURCES,
    requirements: [...DEMO_REQUIREMENTS, { id: "indep", kind: "independent_entry", level: "preference" }],
    arrival: { day: 3, time: arrivalTime },
    now: DEMO_NOW,
  });
}
