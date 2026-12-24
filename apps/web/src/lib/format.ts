import type { EvidenceRole, Observation, Provenance } from "@accesschain/core";

export const PROVENANCE_LABEL: Record<Provenance, string> = {
  live: "Live",
  saved: "Saved snapshot",
  synthetic: "Synthetic",
  unavailable: "Unavailable",
};

export const ROLE_LABEL: Record<EvidenceRole, string> = {
  supports: "Supports",
  contradicts: "Reports a barrier",
  stale: "Out of date",
  unavailable: "Could not be retrieved",
  insufficient: "Not enough on its own",
  derived: "Calculated from the journey",
  superseded: "Replaced by a newer reading",
};

export const AUTHORITY_LABEL = { official: "Official source", user_reported: "User-reported", derived: "Derived by AccessChain", self_attested: "Your own confirmation", venue_reported: "Reported by the venue, not independently verified" } as const;

export const REQUIREMENT_LABEL: Record<string, string> = {
  step_free: "Step-free access",
  wheelchair_vehicle: "Wheelchair-compatible vehicle",
  max_walk: "Walking limit",
  accessible_restroom: "Accessible restroom",
  rest_opportunity: "Places to rest",
  avoid_stairs: "Avoiding stairs",
  open_at_arrival: "Open when you arrive",
  independent_entry: "Entering without staff help",
  elevator_access: "An elevator",
  smooth_surface: "Smooth surfaces",
  accessible_parking: "Accessible parking",
  door_width: "Door width",
  automatic_door: "Automatic door",
};

export function formatTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}

export function ageText(iso: string, now: string): string {
  const ms = new Date(now).getTime() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "just now";
  const min = Math.floor(ms / 60000);
  if (min < 1) return "under a minute before";
  if (min < 60) return `${min} min before`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h} h before`;
  return `${Math.floor(h / 24)} days before`;
}

export function shortLabel(o: Observation): string {
  return `${o.evidenceKind.replace(/_/g, " ")}`;
}
