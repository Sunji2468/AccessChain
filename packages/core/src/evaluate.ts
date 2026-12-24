import {
  DEFAULT_FRESHNESS,
  classifyFreshness,
  formatDuration,
  observationTime,
  type FreshnessPolicy,
} from "./freshness.js";
import { JOURNEY_LABEL } from "./reasons.js";
import {
  DISCLAIMER,
  ENGINE_VERSION,
  JourneySchema,
  ObservationSchema,
  RequirementSchema,
  SEVERITY,
  SourceSchema,
  type Assessment,
  type Condition,
  type Decision,
  type EvidenceIssue,
  type EvidenceKind,
  type EvidenceRef,
  type Journey,
  type JourneyInput,
  type Observation,
  type Provenance,
  type Requirement,
  type RequirementAssessment,
  type RequirementKind,
  type RequirementSummary,
  type RecheckItem,
  type Segment,
  type SegmentAssessment,
  type SegmentKind,
  type Source,
} from "./schema.js";

export interface AssessInput {
  journey: JourneyInput | Journey;
  requirements: Requirement[];
  observations: Observation[];
  sources: Source[];
  /** The assessment time. Passed in so the result is deterministic. */
  now: Date | string;
  freshness?: Partial<FreshnessPolicy>;
}

/** Which requirement kinds are meaningful for each segment kind. A segment's `applies` overrides this. */
export const DEFAULT_APPLIES: Record<SegmentKind, RequirementKind[]> = {
  departure: ["step_free", "avoid_stairs"],
  station_entry: ["step_free", "avoid_stairs", "elevator_access"],
  boarding: ["step_free", "wheelchair_vehicle"],
  ride: ["wheelchair_vehicle"],
  transfer: ["step_free", "avoid_stairs", "elevator_access", "max_walk", "rest_opportunity"],
  station_exit: ["step_free", "avoid_stairs", "elevator_access"],
  walk: ["step_free", "avoid_stairs", "max_walk", "rest_opportunity", "smooth_surface"],
  destination_entrance: ["step_free", "avoid_stairs", "elevator_access", "open_at_arrival", "independent_entry", "door_width", "automatic_door", "smooth_surface"],
  destination_facilities: ["accessible_restroom", "rest_opportunity", "accessible_parking"],
  final_approach: ["step_free", "avoid_stairs", "max_walk", "rest_opportunity", "smooth_surface", "accessible_parking"],
};

/** Observation kinds that also inform a requirement. Stairs and step-free access describe the same fact. */
const EQUIVALENT: Partial<Record<RequirementKind, RequirementKind[]>> = {
  step_free: ["avoid_stairs"],
  avoid_stairs: ["step_free"],
};

const REQUIREMENT_LABEL: Record<RequirementKind, string> = {
  step_free: "step-free access",
  wheelchair_vehicle: "a wheelchair-compatible vehicle",
  max_walk: "the walking limit",
  accessible_restroom: "an accessible restroom",
  rest_opportunity: "somewhere to rest",
  avoid_stairs: "avoiding stairs",
  open_at_arrival: "the entrance being open when you arrive",
  independent_entry: "entering without staff help",
  elevator_access: "an elevator",
  smooth_surface: "a smooth surface",
  accessible_parking: "accessible parking",
  door_width: "a wide enough door",
  automatic_door: "an automatic door",
};

const STEP_FREE_STYLE: RequirementKind[] = ["step_free", "avoid_stairs", "elevator_access"];

/** Evidence about what is currently operating, as opposed to how a place is designed or documented. */
const CURRENT_STATUS: EvidenceKind[] = ["equipment_status", "service_alert", "closure_notice"];
const DESIGN_LEVEL: EvidenceKind[] = ["static_facility", "schedule_attribute", "venue_statement", "opening_hours"];

/**
 * A current-status barrier (an elevator is out of service) does not contradict design-level support
 * (the station has an elevator). Together they mean the access is not available now.
 * Every other barrier/support pair is a genuine disagreement.
 */
function supersedes(barrier: Observation, support: Observation): boolean {
  return CURRENT_STATUS.includes(barrier.evidenceKind) && DESIGN_LEVEL.includes(support.evidenceKind);
}

interface Ctx {
  nowMs: number;
  policy: FreshnessPolicy;
  sources: Map<string, Source>;
  byId: Map<string, Observation>;
}

export function worstCondition(conditions: Condition[]): Condition {
  let worst: Condition = "supported";
  for (const c of conditions) if (SEVERITY[c] > SEVERITY[worst]) worst = c;
  return worst;
}

/**
 * Drops observations that cannot be relied on and says why. Nothing is dropped silently.
 */
export function validateEvidence(
  observations: Observation[],
  segmentIds: Set<string>,
  sources: Source[],
  now: Date | string,
): { valid: Observation[]; issues: EvidenceIssue[] } {
  const nowMs = new Date(now).getTime();
  const sourceIds = new Set(sources.map((s) => s.id));
  const seen = new Set<string>();
  const valid: Observation[] = [];
  const issues: EvidenceIssue[] = [];
  for (const o of observations) {
    if (seen.has(o.id)) {
      issues.push({ observationId: o.id, code: "DUPLICATE_OBSERVATION_ID", message: `Observation id ${o.id} appears more than once. Later copies were ignored.` });
      continue;
    }
    seen.add(o.id);
    if (!sourceIds.has(o.sourceId)) {
      issues.push({ observationId: o.id, code: "UNKNOWN_SOURCE", message: `Observation ${o.id} cites source ${o.sourceId}, which is not listed. It was ignored.` });
      continue;
    }
    if (!segmentIds.has(o.segmentId)) {
      issues.push({ observationId: o.id, code: "UNKNOWN_SEGMENT", message: `Observation ${o.id} refers to segment ${o.segmentId}, which is not in this journey. It was ignored.` });
      continue;
    }
    if (observationTime(o) > nowMs || Date.parse(o.retrievedAt) > nowMs) {
      issues.push({ observationId: o.id, code: "OBSERVATION_FROM_FUTURE", message: `Observation ${o.id} is dated after the assessment time. It was ignored.` });
      continue;
    }
    valid.push(o);
  }
  return { valid, issues };
}

function ageText(ctx: Ctx, o: Observation): string {
  const { ageMs, limitMs } = classifyFreshness(o, ctx.nowMs, ctx.policy);
  return `${formatDuration(ageMs)} old; this kind of information is rechecked after ${formatDuration(limitMs)}`;
}

function srcName(ctx: Ctx, o: Observation): string {
  return ctx.sources.get(o.sourceId)?.name ?? o.sourceId;
}

function appliesTo(segment: Segment, kind: RequirementKind): boolean {
  return (segment.applies ?? DEFAULT_APPLIES[segment.kind]).includes(kind);
}

function relevantObservations(ctx: Ctx, all: Observation[], segment: Segment, kind: RequirementKind): Observation[] {
  const kinds = new Set<RequirementKind>([kind, ...(EQUIVALENT[kind] ?? [])]);
  return all.filter((o) => o.segmentId === segment.id && kinds.has(o.requirement));
}

function decide(condition: Condition, reasonCode: string, explanation: string): Decision {
  return { condition, reasonCode, explanation };
}

function evaluateWalk(segment: Segment, req: Requirement): { decision: Decision; evidence: EvidenceRef[] } {
  const max = req.params?.maxMeters ?? 0;
  const walk = segment.walk;
  if (walk?.meters === undefined || walk.distanceBasis === undefined) {
    return {
      decision: decide(
        "unverified",
        "WALK_DISTANCE_UNKNOWN",
        `No provider-supplied or documented walking distance is recorded for "${segment.label}", so the ${max} m limit cannot be checked. Straight-line distance is not used.`,
      ),
      evidence: [],
    };
  }
  const basis = walk.distanceBasis === "provider" ? "supplied by the routing provider" : `estimated by a documented method (${walk.method})`;
  const ref: EvidenceRef = { observationId: `walk:${segment.id}`, role: "derived" };
  if (walk.meters > max) {
    return {
      decision: decide("barrier", "WALK_EXCEEDS_LIMIT", `"${segment.label}" is ${Math.round(walk.meters)} m (${basis}), which is over the ${max} m limit.`),
      evidence: [ref],
    };
  }
  return {
    decision: decide("supported", "WALK_WITHIN_LIMIT", `"${segment.label}" is ${Math.round(walk.meters)} m (${basis}), within the ${max} m limit.`),
    evidence: [ref],
  };
}

/**
 * A newer observation from the same source and evidence kind replaces older ones, so a feed that
 * reports "in service" and later "out of service" does not conflict with itself. Observations with
 * the same timestamp are all kept, so a source contradicting itself at one instant stays visible.
 * A failed read never supersedes an earlier successful one, so a feed outage cannot hide a known barrier.
 */
function latestPerSource(all: Observation[]): { current: Observation[]; superseded: Observation[] } {
  const newest = new Map<string, number>();
  for (const o of all) {
    if (o.finding === "source_unavailable") continue; // a failed read says nothing about the earlier state
    const key = `${o.sourceId}|${o.evidenceKind}`;
    newest.set(key, Math.max(newest.get(key) ?? -Infinity, observationTime(o)));
  }
  const current: Observation[] = [];
  const superseded: Observation[] = [];
  for (const o of all) {
    if (o.finding === "source_unavailable") {
      current.push(o);
      continue;
    }
    (observationTime(o) === newest.get(`${o.sourceId}|${o.evidenceKind}`) ? current : superseded).push(o);
  }
  return { current, superseded };
}

function evaluateRequirement(ctx: Ctx, observations: Observation[], segment: Segment, req: Requirement): RequirementAssessment {
  if (req.kind === "max_walk") return evaluateRequirementCore(ctx, observations, segment, req);
  const { current, superseded } = latestPerSource(relevantObservations(ctx, observations, segment, req.kind));
  const result = evaluateRequirementCore(ctx, observations, segment, req, current);
  const extra = superseded.map((o) => ({ observationId: o.id, role: "superseded" as const }));
  return extra.length > 0 ? { ...result, evidence: [...result.evidence, ...extra] } : result;
}

function evaluateRequirementCore(
  ctx: Ctx,
  observations: Observation[],
  segment: Segment,
  req: Requirement,
  preselected?: Observation[],
): RequirementAssessment {
  const base = { segmentId: segment.id, requirementId: req.id, kind: req.kind, level: req.level };
  const label = REQUIREMENT_LABEL[req.kind];

  if (req.kind === "max_walk") {
    const { decision, evidence } = evaluateWalk(segment, req);
    return { ...base, ...decision, evidence };
  }

  let relevant = preselected ?? relevantObservations(ctx, observations, segment, req.kind);
  if (req.kind === "door_width") {
    // A documented width is compared with the requirement. A statement without a number cannot satisfy it.
    const min = req.params?.minMillimeters ?? 0;
    relevant = relevant.map((o) => {
      if (o.finding === "source_unavailable") return o;
      if (!o.measurement) return { ...o, finding: "unknown" as const, basis: "absence_of_report" as const, claim: `${o.claim} (no width is stated, so ${label} cannot be checked)` };
      const ok = o.measurement.value >= min;
      return { ...o, finding: ok ? ("supported" as const) : ("barrier" as const), basis: "positive_statement" as const, claim: `${o.claim} Documented clear width ${o.measurement.value} mm, ${ok ? "at or above" : "below"} your minimum of ${min} mm.` };
    });
  }
  const fresh: Observation[] = [];
  const stale: Observation[] = [];
  for (const o of relevant) {
    const state = classifyFreshness(o, ctx.nowMs, ctx.policy).state;
    if (o.finding === "source_unavailable") {
      if (state === "fresh") fresh.push(o);
      continue; // an old failure says nothing about now
    }
    (state === "fresh" ? fresh : stale).push(o);
  }

  const barriers = fresh.filter((o) => o.finding === "barrier" && o.basis === "positive_statement");
  const supports = fresh.filter((o) => o.finding === "supported" && o.basis === "positive_statement");
  const failures = fresh.filter((o) => o.finding === "source_unavailable");
  const absences = relevant.filter((o) => o.basis === "absence_of_report" || o.finding === "unknown");
  const staleBarriers = stale.filter((o) => o.finding === "barrier" && o.basis === "positive_statement");
  // A user report is never enough alone. The traveler's own word counts only for their own departure.
  const adequate = supports.filter((o) => {
    const authority = ctx.sources.get(o.sourceId)?.authority;
    if (authority === "user_reported") return false;
    if (authority === "self_attested") return segment.kind === "departure";
    // A statement about the whole building says nothing about this entrance.
    if (o.scope === "building" && segment.kind === "destination_entrance") return false;
    return true;
  });
  const buildingOnly = supports.filter((o) => o.scope === "building" && segment.kind === "destination_entrance");

  const refs = (list: Observation[], role: EvidenceRef["role"]): EvidenceRef[] =>
    list.map((o) => ({ observationId: o.id, role }));

  // 1. Disagreement is shown, never resolved in favor of the convenient answer.
  const conflictSupports = supports.filter((sup) => barriers.some((b) => !supersedes(b, sup)));
  const conflictBarriers = barriers.filter((b) => supports.some((sup) => !supersedes(b, sup)));
  if (conflictSupports.length > 0 && conflictBarriers.length > 0) {
    const b = conflictBarriers[0]!;
    const sup = conflictSupports[0]!;
    return {
      ...base,
      ...decide(
        "conflicting",
        "SOURCE_CONFLICT",
        `Sources disagree about ${label} at "${segment.label}". ${srcName(ctx, sup)} says it is available ("${sup.claim}"). ${srcName(ctx, b)} reports a barrier ("${b.claim}"). Neither was chosen.`,
      ),
      evidence: [...refs(conflictBarriers, "contradicts"), ...refs(conflictSupports, "contradicts")],
    };
  }

  // 2. A fresh recorded barrier blocks.
  if (barriers.length > 0) {
    const b = barriers[0]!;
    const overridden = supports.filter((sup) => barriers.every((x) => supersedes(x, sup)));
    const note = overridden.length > 0 ? " It is documented as available in general, but the current status report says otherwise." : "";
    return {
      ...base,
      ...decide("barrier", "BARRIER_CONFIRMED", `Recorded barrier for ${label} at "${segment.label}": ${b.claim} (${srcName(ctx, b)}, ${b.provenance} data).${note}`),
      evidence: [...refs(barriers, "contradicts"), ...refs(overridden, "superseded")],
    };
  }

  // 3. An out-of-date barrier that is newer than the only support cannot be waved away.
  if (staleBarriers.length > 0) {
    const newestBarrier = Math.max(...staleBarriers.map(observationTime));
    const newestSupport = supports.length > 0 ? Math.max(...supports.map(observationTime)) : -Infinity;
    if (newestBarrier >= newestSupport) {
      const b = staleBarriers[0]!;
      return {
        ...base,
        ...decide(
          "outdated",
          "STALE_BARRIER_NEWER_THAN_SUPPORT",
          `A barrier for ${label} at "${segment.label}" was recorded by ${srcName(ctx, b)} (${ageText(ctx, b)}). It is newer than any supporting evidence, so it needs rechecking.`,
        ),
        evidence: [...refs(staleBarriers, "stale"), ...refs(supports, "supports")],
      };
    }
  }

  // 4. Support must come from a source other than an unverified user report.
  if (adequate.length > 0) {
    const missing = missingRequiredEvidence(ctx, observations, segment, req.kind);
    if (missing) {
      const kind = missing.kind;
      const kindText = kind.replace(/_/g, " ");
      // Cite what was checked as well, so a "no listing" reading is visible and not just implied.
      const checked = relevant.filter((o) => o.evidenceKind === kind && o.finding === "unknown" && !missing.stale.includes(o) && !missing.failed.includes(o));
      const evidence = [...refs(adequate, "supports"), ...refs(missing.stale, "stale"), ...refs(missing.failed, "unavailable"), ...refs(checked, "insufficient")];
      if (missing.stale.length > 0) {
        return { ...base, ...decide("outdated", "REQUIRED_EVIDENCE_STALE", `${label} at "${segment.label}" is stated, but the ${kindText} evidence it depends on is out of date (${ageText(ctx, missing.stale[0]!)}).`), evidence };
      }
      if (missing.failed.length > 0) {
        return { ...base, ...decide("unavailable", "REQUIRED_EVIDENCE_UNAVAILABLE", `${label} at "${segment.label}" is stated, but the ${kindText} source could not be retrieved${missing.failed[0]!.failureReason ? ` (${missing.failed[0]!.failureReason})` : ""}.`), evidence };
      }
      return { ...base, ...decide("unverified", "REQUIRED_EVIDENCE_MISSING", `${label} at "${segment.label}" is stated, but no current ${kindText} evidence was found. Not finding a report is not proof that equipment works.`), evidence };
    }
    const s = adequate[0]!;
    return {
      ...base,
      ...decide("supported", "SUPPORTED_BY_EVIDENCE", `${srcName(ctx, s)} states ${label} at "${segment.label}": ${s.claim} (${s.provenance} data).`),
      evidence: refs(adequate, "supports"),
    };
  }

  if (buildingOnly.length > 0 && buildingOnly.length === supports.length) {
    return {
      ...base,
      ...decide("unverified", "BUILDING_LEVEL_ONLY", `${srcName(ctx, buildingOnly[0]!)} describes the venue as a whole ("${buildingOnly[0]!.claim}") but does not describe this entrance. A building-level statement is not enough for ${label} at "${segment.label}".`),
      evidence: refs(buildingOnly, "insufficient"),
    };
  }

  if (supports.length > 0) {
    return {
      ...base,
      ...decide("unverified", "USER_REPORT_ONLY", `The only support for ${label} at "${segment.label}" is a report from ${srcName(ctx, supports[0]!)}. A report from a user is not enough on its own.`),
      evidence: refs(supports, "insufficient"),
    };
  }

  if (stale.length > 0) {
    const newest = [...stale].sort((a, b) => observationTime(b) - observationTime(a))[0]!;
    return {
      ...base,
      ...decide("outdated", "EVIDENCE_STALE", `The evidence for ${label} at "${segment.label}" from ${srcName(ctx, newest)} is ${ageText(ctx, newest)}. Recheck it.`),
      evidence: refs(stale, "stale"),
    };
  }

  if (failures.length > 0) {
    const f = failures[0]!;
    return {
      ...base,
      ...decide("unavailable", "SOURCE_UNAVAILABLE", `${srcName(ctx, f)} could not be retrieved for ${label} at "${segment.label}"${f.failureReason ? ` (${f.failureReason})` : ""}. No replacement was substituted.`),
      evidence: refs(failures, "unavailable"),
    };
  }

  if (absences.some((o) => o.basis === "absence_of_report")) {
    return {
      ...base,
      ...decide("unverified", "ABSENCE_NOT_PROOF", `No report was found about ${label} at "${segment.label}". Not finding a report is not proof that it is available.`),
      evidence: refs(absences, "insufficient"),
    };
  }

  if (segment.kind === "final_approach") {
    return {
      ...base,
      ...decide("unverified", "NO_EVIDENCE", `The path to this entrance is not documented, so ${label} on that path is unverified. No route was assumed from a straight line.`),
      evidence: refs(absences, "insufficient"),
    };
  }

  return {
    ...base,
    ...decide("unverified", "NO_EVIDENCE", `No evidence about ${label} at "${segment.label}" has been recorded.`),
    evidence: refs(absences, "insufficient"),
  };
}

function missingRequiredEvidence(
  ctx: Ctx,
  observations: Observation[],
  segment: Segment,
  kind: RequirementKind,
): { kind: EvidenceKind; stale: Observation[]; failed: Observation[] } | null {
  if (!STEP_FREE_STYLE.includes(kind) || !segment.requiredEvidence) return null;
  const mine = latestPerSource(relevantObservations(ctx, observations, segment, kind)).current;
  for (const required of segment.requiredEvidence) {
    const ofKind = mine.filter((o) => o.evidenceKind === required);
    const freshSupport = ofKind.some(
      (o) => o.finding === "supported" && o.basis === "positive_statement" && classifyFreshness(o, ctx.nowMs, ctx.policy).state === "fresh",
    );
    if (freshSupport) continue;
    const stale = ofKind.filter(
      (o) => o.finding !== "source_unavailable" && o.finding !== "barrier" && classifyFreshness(o, ctx.nowMs, ctx.policy).state === "stale",
    );
    const failed = ofKind.filter((o) => o.finding === "source_unavailable" && classifyFreshness(o, ctx.nowMs, ctx.policy).state === "fresh");
    return { kind: required, stale, failed };
  }
  return null;
}

function aggregate(
  decisions: Decision[],
  supportedReason: string,
  supportedText: string,
): Decision {
  if (decisions.length === 0) return decide("supported", "NO_ESSENTIAL_REQUIREMENT_APPLIES", "No essential requirement applies to this segment.");
  const worst = worstCondition(decisions.map((d) => d.condition));
  if (worst === "supported") return decide("supported", supportedReason, supportedText);
  return decisions.find((d) => d.condition === worst)!;
}

const RECHECK_ACTION: Record<Exclude<Condition, "supported" | "barrier">, string> = {
  outdated: "Recheck this information with the source before you travel.",
  unavailable: "Try the source again later or contact the operator directly.",
  unverified: "Confirm this with the operator or venue. No usable evidence was found.",
  conflicting: "Contact the operator to find out which source is correct.",
};

function coverageGaps(journey: Journey, essentialReqs: Requirement[], essentialSegments: Segment[]): string[] {
  const gaps: string[] = [];
  const kinds = new Set(essentialSegments.map((s) => s.kind));
  if (journey.scope === "entrance") {
    if (!kinds.has("destination_entrance")) gaps.push("no essential entrance segment");
    for (const req of essentialReqs) if (!essentialSegments.some((s) => appliesTo(s, req.kind))) gaps.push(`no segment carries ${REQUIREMENT_LABEL[req.kind]}`);
    return gaps;
  }
  if (!kinds.has("departure")) gaps.push("no essential departure segment");
  if (!kinds.has("destination_entrance")) gaps.push("no essential destination entrance segment");
  if (kinds.has("ride") && !kinds.has("boarding")) gaps.push("a ride with no boarding segment");
  if (journey.returnRequested && !essentialSegments.some((s) => s.direction === "return")) {
    gaps.push("a return trip was requested but no return segment is recorded");
  }
  for (const req of essentialReqs) {
    const covered = essentialSegments.some((s) => appliesTo(s, req.kind));
    if (!covered) gaps.push(`no segment carries ${REQUIREMENT_LABEL[req.kind]}`);
  }
  return gaps;
}

/**
 * Deterministic journey assessment. Pure: the same input, including `now`, always gives the same output.
 * Throws a ZodError for structurally invalid input. Semantic problems with observations are
 * reported in `issues` instead.
 */
export function assessJourney(input: AssessInput): Assessment {
  const journey = JourneySchema.parse(input.journey);
  const requirements = input.requirements.map((r) => RequirementSchema.parse(r));
  const sources = input.sources.map((s) => SourceSchema.parse(s));
  // Sorted by id so the result never depends on the order the caller supplied.
  const observationsIn = input.observations.map((o) => ObservationSchema.parse(o)).sort((a, b) => a.id.localeCompare(b.id));
  const policy: FreshnessPolicy = { ...DEFAULT_FRESHNESS, ...input.freshness };
  const nowIso = new Date(input.now).toISOString();
  const { valid: observations, issues } = validateEvidence(observationsIn, new Set(journey.segments.map((s) => s.id)), sources, nowIso);
  const ctx: Ctx = {
    nowMs: new Date(nowIso).getTime(),
    policy,
    sources: new Map(sources.map((s) => [s.id, s])),
    byId: new Map(observations.map((o) => [o.id, o])),
  };

  const essentialReqs = requirements.filter((r) => r.level === "essential");
  const preferenceReqs = requirements.filter((r) => r.level === "preference");

  const segments: SegmentAssessment[] = journey.segments.map((segment) => {
    const results = essentialReqs.filter((r) => appliesTo(segment, r.kind)).map((r) => evaluateRequirement(ctx, observations, segment, r));
    const decision = aggregate(results, "SUPPORTED_BY_EVIDENCE", `Every essential requirement that applies to "${segment.label}" has current supporting evidence.`);
    return {
      segmentId: segment.id,
      label: segment.label,
      segmentKind: segment.kind,
      direction: segment.direction,
      essential: segment.essential,
      requirements: results,
      ...decision,
    };
  });

  const preferences: Assessment["preferences"] = [];
  for (const segment of journey.segments) {
    for (const req of preferenceReqs) {
      if (!appliesTo(segment, req.kind)) continue;
      const r = evaluateRequirement(ctx, observations, segment, req);
      preferences.push({ segmentId: segment.id, requirementId: req.id, kind: req.kind, condition: r.condition, reasonCode: r.reasonCode, explanation: r.explanation });
    }
  }

  const essentialSegments = journey.segments.filter((s) => s.essential);
  const countedSegments = segments.filter((s) => s.essential);

  // Per requirement across the journey.
  const requirementSummaries: RequirementSummary[] = requirements.map((req) => {
    const rows = segments.flatMap((s) => (s.essential || req.level === "preference" ? s.requirements : [])).filter((r) => r.requirementId === req.id);
    const prefRows = preferences.filter((p) => p.requirementId === req.id);
    const decisions: Decision[] = req.level === "essential" ? rows : prefRows;
    const ids = req.level === "essential" ? rows.map((r) => r.segmentId) : prefRows.map((p) => p.segmentId);
    if (decisions.length === 0) {
      return { requirementId: req.id, kind: req.kind, level: req.level, segmentIds: [], ...decide("unverified", "INCOMPLETE_COVERAGE", `No segment in this journey carries ${REQUIREMENT_LABEL[req.kind]}, so it was not assessed.`) };
    }
    const decision = aggregate(decisions, "SUPPORTED_BY_EVIDENCE", `${REQUIREMENT_LABEL[req.kind][0]!.toUpperCase()}${REQUIREMENT_LABEL[req.kind].slice(1)} has current supporting evidence on every segment it applies to.`);
    const worstIds = decisions.map((d, i) => ({ d, id: ids[i]! })).filter((x) => x.d.condition === decision.condition).map((x) => x.id);
    return { requirementId: req.id, kind: req.kind, level: req.level, segmentIds: worstIds, ...decision };
  });

  const recheck: RecheckItem[] = [];
  for (const s of countedSegments) {
    for (const r of s.requirements) {
      if (r.condition === "supported" || r.condition === "barrier") continue;
      recheck.push({ segmentId: s.segmentId, requirementId: r.requirementId, condition: r.condition, reasonCode: r.reasonCode, action: RECHECK_ACTION[r.condition] });
    }
  }

  // Journey decision.
  let journeyDecision: Decision;
  const gaps = coverageGaps(journey, essentialReqs, essentialSegments);
  if (essentialReqs.length === 0) {
    journeyDecision = decide("unverified", "NO_REQUIREMENTS_SELECTED", "No essential requirements were selected, so nothing was assessed.");
  } else if (essentialSegments.length === 0) {
    journeyDecision = decide("unverified", "NO_ESSENTIAL_SEGMENTS", "This journey has no essential segments to assess.");
  } else {
    const worst = worstCondition(countedSegments.map((s) => s.condition));
    const culprit = countedSegments.find((s) => s.condition === worst);
    if (worst === "supported") {
      if (gaps.length > 0) {
        journeyDecision = decide("unverified", "INCOMPLETE_COVERAGE", `The recorded segments are supported, but the journey is incomplete: ${gaps.join("; ")}.`);
        for (const gap of gaps) recheck.push({ segmentId: "journey", condition: "unverified", reasonCode: "INCOMPLETE_COVERAGE", action: `Add the missing part of the journey: ${gap}.` });
      } else {
        journeyDecision = decide("supported", "JOURNEY_SUPPORTED", `${JOURNEY_LABEL.supported}. Conditions can change, so recheck before you travel.`);
      }
    } else {
      const code = { barrier: "JOURNEY_BLOCKED", conflicting: "JOURNEY_CONFLICT", outdated: "JOURNEY_NEEDS_RECHECK", unavailable: "JOURNEY_SOURCE_UNAVAILABLE", unverified: "JOURNEY_UNVERIFIED" }[worst];
      journeyDecision = decide(worst, code, `${JOURNEY_LABEL[worst]}. First affected segment: "${culprit!.label}". ${culprit!.explanation}`);
    }
  }

  const relied = new Set<string>();
  for (const s of segments) for (const r of s.requirements) for (const e of r.evidence) relied.add(e.observationId);
  const provenance: Record<Provenance, number> = { live: 0, saved: 0, synthetic: 0, unavailable: 0 };
  for (const id of relied) {
    const o = ctx.byId.get(id);
    if (o) provenance[o.provenance] += 1;
  }

  return {
    journeyId: journey.id,
    assessedAt: nowIso,
    engineVersion: ENGINE_VERSION,
    disclaimer: DISCLAIMER,
    ...journeyDecision,
    segments,
    requirements: requirementSummaries,
    preferences,
    recheck,
    issues,
    provenance,
  };
}
