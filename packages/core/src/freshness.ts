import type { EvidenceKind, Observation } from "./schema.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/** Maximum age before an observation of this kind must be rechecked. */
export type FreshnessPolicy = Record<EvidenceKind, number>;

export const DEFAULT_FRESHNESS: FreshnessPolicy = {
  equipment_status: 30 * MINUTE,
  service_alert: 15 * MINUTE,
  schedule_attribute: 90 * DAY,
  static_facility: 365 * DAY,
  venue_statement: 365 * DAY,
  opening_hours: 90 * DAY,
  closure_notice: 24 * 60 * MINUTE,
  user_report: 7 * DAY,
  // A computed observation is only as good as its inputs. The engine only creates these
  // for walking distance and treats them as always fresh because the inputs are in the journey.
  computed: Number.POSITIVE_INFINITY,
};

export type Freshness = "fresh" | "stale" | "future";

export interface FreshnessResult {
  state: Freshness;
  ageMs: number;
  limitMs: number;
}

/** The time an observation describes: when it was observed, else when it was retrieved. */
export function observationTime(observation: Observation): number {
  return Date.parse(observation.observedAt ?? observation.retrievedAt);
}

export function classifyFreshness(
  observation: Observation,
  now: Date | string | number,
  policy: FreshnessPolicy = DEFAULT_FRESHNESS,
): FreshnessResult {
  const nowMs = typeof now === "number" ? now : new Date(now).getTime();
  const ageMs = nowMs - observationTime(observation);
  const limitMs = policy[observation.evidenceKind];
  if (ageMs < 0) return { state: "future", ageMs, limitMs };
  return { state: ageMs <= limitMs ? "fresh" : "stale", ageMs, limitMs };
}

/** "3 hours", "45 minutes", "12 days". Rounds down and never claims precision it lacks. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms)) return "no limit";
  const minutes = Math.floor(ms / MINUTE);
  if (minutes < 1) return "under a minute";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"}`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"}`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"}`;
}
