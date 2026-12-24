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
