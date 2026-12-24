import { assessJourney } from "./evaluate.js";
import type { FreshnessPolicy } from "./freshness.js";
import { SEVERITY, type Assessment, type JourneyInput, type Observation, type Requirement, type Source } from "./schema.js";
import { JourneySchema } from "./schema.js";

export interface Candidate {
  journey: JourneyInput;
  observations: Observation[];
}

export interface CandidateMetrics {
  durationMinutes?: number;
  durationBasis?: "provider" | "documented_estimate";
  transfers?: number;
  /** Sum of walking segments. Present only when every walking segment has a sourced distance. */
  walkingMeters?: number;
  barrierCount: number;
  outstandingCount: number;
}

export interface CandidateResult {
  journeyId: string;
  label: string;
  assessment: Assessment;
  metrics: CandidateMetrics;
  /** 1 is the best option. Ordering only uses the assessment and metrics, never an accessibility score. */
  rank: number;
  tradeoff: string;
}

export interface CompareInput {
  candidates: Candidate[];
  requirements: Requirement[];
  sources: Source[];
  now: Date | string;
  /** The journey the traveler started with. Defaults to the first candidate. */
  baselineId?: string;
  freshness?: Partial<FreshnessPolicy>;
}

function metricsFor(candidate: Candidate, assessment: Assessment): CandidateMetrics {
  const journey = JourneySchema.parse(candidate.journey);
  const walkers = journey.segments.filter((s) => s.kind === "walk" || s.kind === "transfer");
  const allKnown = walkers.every((s) => s.walk?.meters !== undefined && s.walk.distanceBasis !== undefined);
  const walkingMeters = walkers.length > 0 && allKnown ? walkers.reduce((sum, s) => sum + (s.walk!.meters ?? 0), 0) : undefined;
  const barrierCount = assessment.segments.filter((s) => s.essential).flatMap((s) => s.requirements).filter((r) => r.condition === "barrier").length;
  return {
    durationMinutes: journey.duration?.minutes,
    durationBasis: journey.duration?.basis,
    transfers: journey.transfers,
    walkingMeters,
    barrierCount,
    outstandingCount: assessment.recheck.length,
  };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function tradeoffText(base: CandidateResult | undefined, self: CandidateResult): string {
  if (!base || base.journeyId === self.journeyId) return "This is the journey you started with.";
  const parts: string[] = [];
  if (base.metrics.barrierCount > 0 && self.metrics.barrierCount === 0) {
    parts.push("Records no known barrier on its essential segments, where your original journey has one");
  } else if (self.metrics.barrierCount > 0) {
    parts.push(`Also records ${plural(self.metrics.barrierCount, "known barrier")}`);
  }
  const a = base.metrics;
  const b = self.metrics;
  if (a.durationMinutes !== undefined && b.durationMinutes !== undefined && a.durationBasis === b.durationBasis) {
    const diff = Math.round(b.durationMinutes - a.durationMinutes);
    const via = b.durationBasis === "provider" ? "provider-supplied" : "estimated";
    parts.push(diff === 0 ? `Same ${via} travel time` : `${plural(Math.abs(diff), "minute")} ${diff > 0 ? "longer" : "shorter"} (${via} times)`);
  } else {
    parts.push("Travel time is not available from a provider for both options, so no time comparison is made");
  }
  if (a.transfers !== undefined && b.transfers !== undefined && a.transfers !== b.transfers) {
    parts.push(`${plural(Math.abs(b.transfers - a.transfers), "transfer")} ${b.transfers > a.transfers ? "more" : "fewer"}`);
  }
  if (a.walkingMeters !== undefined && b.walkingMeters !== undefined && a.walkingMeters !== b.walkingMeters) {
    const d = Math.round(b.walkingMeters - a.walkingMeters);
    parts.push(`${Math.abs(d)} m ${d > 0 ? "more" : "less"} walking (sourced distances)`);
  }
  parts.push(self.metrics.outstandingCount === 0 ? "Nothing is outstanding to confirm" : `${plural(self.metrics.outstandingCount, "item")} still to confirm`);
  return `${parts.join(". ")}.`;
}

/**
 * Re-evaluates every segment of every candidate from its own evidence. A candidate never inherits a
 * condition from the original journey.
 */
export function compareCandidates(input: CompareInput): CandidateResult[] {
  const evaluated = input.candidates.map((candidate) => {
    const assessment = assessJourney({
      journey: candidate.journey,
      requirements: input.requirements,
      observations: candidate.observations,
      sources: input.sources,
      now: input.now,
      freshness: input.freshness,
    });
    return {
      journeyId: assessment.journeyId,
      label: JourneySchema.parse(candidate.journey).label,
      assessment,
      metrics: metricsFor(candidate, assessment),
    };
  });

  const order = [...evaluated].sort((x, y) => {
    const sev = SEVERITY[x.assessment.condition] - SEVERITY[y.assessment.condition];
    if (sev !== 0) return sev;
    if (x.metrics.outstandingCount !== y.metrics.outstandingCount) return x.metrics.outstandingCount - y.metrics.outstandingCount;
    if (x.metrics.barrierCount !== y.metrics.barrierCount) return x.metrics.barrierCount - y.metrics.barrierCount;
    const dx = x.metrics.durationMinutes ?? Number.POSITIVE_INFINITY;
    const dy = y.metrics.durationMinutes ?? Number.POSITIVE_INFINITY;
    if (dx !== dy) return dx - dy;
    const tx = x.metrics.transfers ?? Number.POSITIVE_INFINITY;
    const ty = y.metrics.transfers ?? Number.POSITIVE_INFINITY;
    if (tx !== ty) return tx - ty;
    return x.journeyId.localeCompare(y.journeyId);
  });

  const withRank = order.map((r, i) => ({ ...r, rank: i + 1, tradeoff: "" }));
  const first = input.candidates[0];
  const baselineId = input.baselineId ?? (first ? JourneySchema.parse(first.journey).id : undefined);
  const baseline = withRank.find((r) => r.journeyId === baselineId);
  for (const r of withRank) r.tradeoff = tradeoffText(baseline, r);
  return withRank;
}
