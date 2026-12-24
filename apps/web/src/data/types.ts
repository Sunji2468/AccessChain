import type { RequirementKind } from "@accesschain/core";

export interface LocationEntry {
  id: string;
  label: string;
  role: "start" | "destination";
  kind: "neighborhood" | "venue";
  aliases: string[];
}
export interface SampleEntry {
  id: string;
  label: string;
  originId: string;
  destinationId: string;
  departTime: string;
  returnTime: string;
  status: string;
}
export interface RequirementInfo {
  kind: RequirementKind;
  label: string;
  help: string;
  unit?: string;
}
export interface Coverage {
  schema: string;
  city: string;
  cityName: string;
  coverage: string;
  note: string;
  locations: LocationEntry[];
  samples: SampleEntry[];
  journeys: Array<{ id: string; originId: string; destinationId: string; label: string }>;
  requirements: RequirementInfo[];
}
