import type { JourneyInput, Observation, Source } from "@accesschain/core";

export interface EquipmentRef {
  no: string;
  serving?: string;
  redundant: boolean;
}
export interface SegmentMeta {
  stopId?: string;
  station?: string;
  equipment?: EquipmentRef[];
  scheduledMinutes?: number;
  scheduledTrips?: number;
  scheduledMethod?: string;
  note?: string;
  venue?: string;
  returnOf?: string;
}
export interface FixtureJourney {
  id: string;
  label: string;
  originId: string;
  destinationId: string;
  alternativeOf: string | null;
  journey: JourneyInput;
  observations: Observation[];
  segmentMeta: Record<string, SegmentMeta>;
  notes: string[];
}
export interface FixtureBundle {
  schema: string;
  city: string;
  capturedAt: string;
  feedsCapturedAt: string;
  provenance: "saved";
  sources: Source[];
  gtfsFacts: { hasWheelchairBoarding: boolean; hasWheelchairAccessible: boolean; hasPathways: boolean };
  journeys: FixtureJourney[];
}

import type { Entrance, EntranceRecord } from "@accesschain/core";

export interface OsmCandidate {
  id: number;
  lat: number;
  lon: number;
  tags: Record<string, string>;
}
export interface VenueEntranceData {
  venueId: string;
  label: string;
  entrances: Entrance[];
  /** Engine observations converted from the record's facts. */
  observations: Observation[];
  /** The record as published, in the AccessChain Entrance Record format. */
  record: EntranceRecord;
  /** OpenStreetMap entrance nodes that no source ties to a documented entrance. Shown as unknown. */
  osmCandidates: OsmCandidate[];
  notes: string[];
}
export interface EntrancesBundle {
  schema: string;
  capturedAt: string;
  venues: Record<string, VenueEntranceData>;
}

/** The entrances file as stored: one published record per venue plus unmatched map nodes. */
export interface RawEntrancesBundle {
  schema: string;
  capturedAt: string;
  venues: Record<string, { record: unknown; osmCandidates: OsmCandidate[] }>;
}
