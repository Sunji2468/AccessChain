import { assessJourney, compareCandidates, type JourneyInput, type Observation, type Requirement, type Source } from "@accesschain/core";

/**
 * An illustrative scenario for the landing page. Every observation is synthetic and labeled so in the
 * interface. It exists to show how the real engine reacts when one piece of equipment stops working.
 * It describes no real station, venue or agency.
 */
export const DEMO_NOW = "2026-03-10T12:00:00.000Z";
const minutesAgo = (m: number) => new Date(new Date(DEMO_NOW).getTime() - m * 60_000).toISOString();

export const DEMO_REQUIREMENTS: Requirement[] = [
  { id: "step", kind: "step_free", level: "essential" },
  { id: "veh", kind: "wheelchair_vehicle", level: "essential" },
];

export const DEMO_SOURCES: Source[] = [
  { id: "sched", name: "Illustrative schedule feed", url: "https://example.org/illustrative/schedule", authority: "official" },
  { id: "equip", name: "Illustrative equipment status feed", url: "https://example.org/illustrative/equipment", authority: "official" },
  { id: "venue", name: "Illustrative venue page", url: "https://example.org/illustrative/venue", authority: "official" },
];

const est = { basis: "documented_estimate" as const, method: "Illustrative figure for this example only" };

export const ORIGINAL: JourneyInput = {
  id: "demo-original",
  label: "Your journey",
  city: "illustrative",
  transfers: 0,
  duration: { minutes: 34, ...est },
  segments: [
    { id: "o-dep", kind: "departure", label: "Leave home", essential: true },
    { id: "o-entry", kind: "station_entry", label: "Enter the station", essential: true, requiredEvidence: ["equipment_status"] },
    { id: "o-board", kind: "boarding", label: "Board the train", essential: true },
    { id: "o-ride", kind: "ride", label: "Ride", essential: true },
    { id: "o-dest", kind: "destination_entrance", label: "Destination entrance", essential: true },
  ],
};

export const ALTERNATIVE: JourneyInput = {
  id: "demo-alt",
  label: "Via the next station",
  city: "illustrative",
  transfers: 1,
  duration: { minutes: 46, ...est },
  segments: [
    { id: "a-dep", kind: "departure", label: "Leave home", essential: true },
    { id: "a-entry", kind: "station_entry", label: "Enter the next station", essential: true, requiredEvidence: ["equipment_status"] },
    { id: "a-board", kind: "boarding", label: "Board the train", essential: true },
    { id: "a-ride", kind: "ride", label: "Ride and transfer", essential: true },
    { id: "a-dest", kind: "destination_entrance", label: "Destination entrance", essential: true },
  ],
};

function support(id: string, segmentId: string, requirement: Observation["requirement"], sourceId: string, evidenceKind: Observation["evidenceKind"], claim: string, minutes = 5): Observation {
  return { id, segmentId, requirement, finding: "supported", basis: "positive_statement", evidenceKind, claim, sourceId, provenance: "synthetic", retrievedAt: minutesAgo(minutes) };
}

const baseObservations: Observation[] = [
  support("d1", "o-dep", "step_free", "venue", "venue_statement", "Level exit from home"),
  support("d2", "o-entry", "step_free", "sched", "static_facility", "Elevator from street to platform"),
  support("d3", "o-entry", "step_free", "equip", "equipment_status", "Elevator in service", 12),
  support("d4", "o-board", "step_free", "sched", "schedule_attribute", "Level boarding"),
  support("d5", "o-board", "wheelchair_vehicle", "sched", "schedule_attribute", "Wheelchair-accessible vehicle"),
  support("d6", "o-ride", "wheelchair_vehicle", "sched", "schedule_attribute", "Wheelchair-accessible vehicle"),
  support("d7", "o-dest", "step_free", "venue", "venue_statement", "Step-free main entrance"),
];

export const OUTAGE: Observation = {
  id: "d-outage", segmentId: "o-entry", requirement: "step_free", finding: "barrier", basis: "positive_statement",
  evidenceKind: "equipment_status", claim: "Elevator out of service", sourceId: "equip", provenance: "synthetic", retrievedAt: minutesAgo(1),
};

// The alternative is evaluated from its own evidence. The destination entrance has none yet.
const alternativeObservations: Observation[] = [
  support("e1", "a-dep", "step_free", "venue", "venue_statement", "Level exit from home"),
  support("e2", "a-entry", "step_free", "sched", "static_facility", "Elevator from street to platform"),
  support("e3", "a-entry", "step_free", "equip", "equipment_status", "Elevator in service", 3),
  support("e4", "a-board", "step_free", "sched", "schedule_attribute", "Level boarding"),
  support("e5", "a-board", "wheelchair_vehicle", "sched", "schedule_attribute", "Wheelchair-accessible vehicle"),
  support("e6", "a-ride", "wheelchair_vehicle", "sched", "schedule_attribute", "Wheelchair-accessible vehicle"),
];

export function runDemo(outage: boolean) {
  const originalObs = outage ? [...baseObservations, OUTAGE] : baseObservations;
  const assessment = assessJourney({ journey: ORIGINAL, requirements: DEMO_REQUIREMENTS, observations: originalObs, sources: DEMO_SOURCES, now: DEMO_NOW });
  const comparison = compareCandidates({
    candidates: [
      { journey: ORIGINAL, observations: originalObs },
      { journey: ALTERNATIVE, observations: alternativeObservations },
    ],
    requirements: DEMO_REQUIREMENTS,
    sources: DEMO_SOURCES,
    now: DEMO_NOW,
    baselineId: ORIGINAL.id,
  });
  return { assessment, comparison };
}
