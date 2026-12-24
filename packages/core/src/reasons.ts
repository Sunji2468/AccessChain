import type { Condition } from "./schema.js";

/**
 * Every reason code the engine can emit, with the condition it belongs to.
 * Explanations are composed in evaluate.ts from these codes and the evidence at hand.
 * No code or explanation promises future conditions or uses safety or guarantee language.
 */
export const REASONS = {
  SUPPORTED_BY_EVIDENCE: "supported",
  WALK_WITHIN_LIMIT: "supported",
  NO_ESSENTIAL_REQUIREMENT_APPLIES: "supported",
  JOURNEY_SUPPORTED: "supported",

  BARRIER_CONFIRMED: "barrier",
  WALK_EXCEEDS_LIMIT: "barrier",
  JOURNEY_BLOCKED: "barrier",

  SOURCE_CONFLICT: "conflicting",
  JOURNEY_CONFLICT: "conflicting",

  EVIDENCE_STALE: "outdated",
  STALE_BARRIER_NEWER_THAN_SUPPORT: "outdated",
  REQUIRED_EVIDENCE_STALE: "outdated",
  JOURNEY_NEEDS_RECHECK: "outdated",

  SOURCE_UNAVAILABLE: "unavailable",
  REQUIRED_EVIDENCE_UNAVAILABLE: "unavailable",
  JOURNEY_SOURCE_UNAVAILABLE: "unavailable",

  NO_EVIDENCE: "unverified",
  ABSENCE_NOT_PROOF: "unverified",
  USER_REPORT_ONLY: "unverified",
  BUILDING_LEVEL_ONLY: "unverified",
  WALK_DISTANCE_UNKNOWN: "unverified",
  REQUIRED_EVIDENCE_MISSING: "unverified",
  INCOMPLETE_COVERAGE: "unverified",
  NO_REQUIREMENTS_SELECTED: "unverified",
  NO_ESSENTIAL_SEGMENTS: "unverified",
  JOURNEY_UNVERIFIED: "unverified",
} as const satisfies Record<string, Condition>;

export type ReasonCode = keyof typeof REASONS;

export function conditionOf(code: ReasonCode): Condition {
  return REASONS[code];
}

/** Plain labels for each condition. Always shown with an icon and never by color alone. */
export const CONDITION_LABEL: Record<Condition, string> = {
  supported: "Supported by available evidence",
  barrier: "Known barrier",
  unverified: "Unverified",
  conflicting: "Conflicting information",
  outdated: "Outdated information",
  unavailable: "Unavailable source",
};

/** Journey-level wording. Never says a journey is guaranteed or fully accessible. */
export const JOURNEY_LABEL: Record<Condition, string> = {
  supported: "Every essential segment is supported by available evidence",
  barrier: "Blocked by a known barrier",
  unverified: "Some essential segments are unverified",
  conflicting: "Sources conflict on an essential segment",
  outdated: "Evidence needs rechecking",
  unavailable: "A source could not be retrieved",
};
