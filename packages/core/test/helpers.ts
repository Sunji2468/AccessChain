import type { JourneyInput, Observation, Requirement, Source } from "../src/index.js";

export const NOW = "2026-03-10T12:00:00.000Z";

export function minutesAgo(minutes: number, from: string = NOW): string {
  return new Date(new Date(from).getTime() - minutes * 60_000).toISOString();
}
export function daysAgo(days: number): string {
  return minutesAgo(days * 24 * 60);
}

export const SOURCES: Source[] = [
  { id: "gtfs", name: "Transit schedule feed (synthetic test source)", url: "https://example.test/gtfs", authority: "official" },
  { id: "equip", name: "Equipment status feed (synthetic test source)", url: "https://example.test/equipment", authority: "official" },
  { id: "venue", name: "Venue accessibility page (synthetic test source)", url: "https://example.test/venue", authority: "official" },
  { id: "rider", name: "Rider report (synthetic test source)", url: "https://example.test/reports", authority: "user_reported" },
];

export const STEP_FREE: Requirement = { id: "r-step", kind: "step_free", level: "essential" };
export const WHEELCHAIR_VEHICLE: Requirement = { id: "r-veh", kind: "wheelchair_vehicle", level: "essential" };

/** A complete outbound journey: departure, station entry, boarding, ride, destination entrance. */
export function journey(overrides: Partial<JourneyInput> = {}): JourneyInput {
  return {
    id: "j1",
    label: "Test journey",
    city: "nyc",
    segments: [
      { id: "dep", kind: "departure", label: "Leave home", essential: true },
      { id: "entry", kind: "station_entry", label: "Station entrance", essential: true, requiredEvidence: ["equipment_status"] },
      { id: "board", kind: "boarding", label: "Board train", essential: true },
      { id: "ride", kind: "ride", label: "Ride", essential: true },
      { id: "dest", kind: "destination_entrance", label: "Venue entrance", essential: true },
    ],
    ...overrides,
  } as JourneyInput;
}

let counter = 0;
export function obs(partial: Partial<Observation> & Pick<Observation, "segmentId" | "requirement">): Observation {
  counter += 1;
  return {
    id: `o${String(counter).padStart(4, "0")}`,
    finding: "supported",
    basis: "positive_statement",
    evidenceKind: "static_facility",
    claim: "Step-free route documented",
    sourceId: "gtfs",
    provenance: "saved",
    retrievedAt: minutesAgo(10),
    ...partial,
  };
}

/** Fresh, adequate evidence for every applicable essential requirement of `journey()`. */
export function fullSupport(): Observation[] {
  return [
    obs({ segmentId: "dep", requirement: "step_free", sourceId: "venue", evidenceKind: "venue_statement", claim: "Home exit is level" }),
    obs({ segmentId: "entry", requirement: "step_free", sourceId: "gtfs", evidenceKind: "static_facility", claim: "Elevator from street to mezzanine" }),
    obs({ segmentId: "entry", requirement: "step_free", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator reported in service" }),
    obs({ segmentId: "board", requirement: "step_free", sourceId: "gtfs", evidenceKind: "schedule_attribute", claim: "wheelchair_boarding=1" }),
    obs({ segmentId: "board", requirement: "wheelchair_vehicle", sourceId: "gtfs", evidenceKind: "schedule_attribute", claim: "wheelchair_accessible=1" }),
    obs({ segmentId: "ride", requirement: "wheelchair_vehicle", sourceId: "gtfs", evidenceKind: "schedule_attribute", claim: "wheelchair_accessible=1" }),
    obs({ segmentId: "dest", requirement: "step_free", sourceId: "venue", evidenceKind: "venue_statement", claim: "Step-free main entrance" }),
  ];
}
