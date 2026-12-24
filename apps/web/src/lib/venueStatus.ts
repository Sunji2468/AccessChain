import type { Condition, EntranceChoice } from "@accesschain/core";

/**
 * A venue's overall standing for the traveler's needs, drawn from the entrance engine.
 * Four states, each with a label and an icon, so color is never the only signal.
 */
export type VenueStatus = "supported" | "check" | "barrier" | "unknown";

export const VENUE_STATUS_LABEL: Record<VenueStatus, string> = {
  supported: "An entrance has current evidence",
  check: "Alternative entrance to check",
  barrier: "Barrier at every documented entrance",
  unknown: "Not enough documented",
};
export const VENUE_STATUS_CONDITION: Record<VenueStatus, Condition> = { supported: "supported", check: "conflicting", barrier: "barrier", unknown: "unverified" };

export function venueStatus(choice: EntranceChoice): VenueStatus {
  if (choice.status === "supported") return "supported";
  if (choice.status === "none") return "barrier";
  const best = choice.ranked.find((r) => r.entranceId === choice.recommendedId);
  const reqs = best?.assessment.segments.flatMap((s) => s.requirements) ?? [];
  // A candidate with at least one need backed by evidence is worth checking. One with no backed need is simply undocumented.
  return reqs.some((r) => r.condition === "supported") && !choice.primaryProblem?.explanation.includes("describes the venue as a whole") ? "check" : "unknown";
}
