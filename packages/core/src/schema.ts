import { z } from "zod";

/** Version of the evaluation rules. Stored in every assessment. */
export const ENGINE_VERSION = "0.1.0";

export const CONDITIONS = ["supported", "barrier", "unverified", "conflicting", "outdated", "unavailable"] as const;
export const ConditionSchema = z.enum(CONDITIONS);
export type Condition = z.infer<typeof ConditionSchema>;

/** Higher is worse. Used to pick the worst condition across requirements, segments and journeys. */
export const SEVERITY: Record<Condition, number> = {
  barrier: 5,
  conflicting: 4,
  outdated: 3,
  unavailable: 2,
  unverified: 1,
  supported: 0,
};

export const REQUIREMENT_KINDS = [
  "step_free",
  "wheelchair_vehicle",
  "max_walk",
  "accessible_restroom",
  "rest_opportunity",
  "avoid_stairs",
  /** The entrance is open at the planned arrival time. Added automatically for entrance assessment. */
  "open_at_arrival",
  /** The traveler can enter without calling for staff help or using an intercom. */
  "independent_entry",
  /** An elevator, not only a ramp or escalator, is available where levels change. */
  "elevator_access",
  /** Smooth, firm surfaces on the path and at the entrance. */
  "smooth_surface",
  /** Accessible parking, and a connection from it to the entrance. */
  "accessible_parking",
  /** A documented door clear width of at least `params.minMillimeters`. */
  "door_width",
  /** The entrance door opens automatically. */
  "automatic_door",
] as const;
export const RequirementKindSchema = z.enum(REQUIREMENT_KINDS);
export type RequirementKind = z.infer<typeof RequirementKindSchema>;

export const LevelSchema = z.enum(["essential", "preference"]);
export type Level = z.infer<typeof LevelSchema>;

export const ProvenanceSchema = z.enum(["live", "saved", "synthetic", "unavailable"]);
export type Provenance = z.infer<typeof ProvenanceSchema>;

/**
 * `self_attested`: the traveler confirms something about their own start. Adequate only for the departure segment.
 * `venue_reported`: a venue operator states it through a portal. Counts like a venue's own page, and is shown as not independently verified.
 */
export const AuthoritySchema = z.enum(["official", "user_reported", "derived", "self_attested", "venue_reported"]);
export type Authority = z.infer<typeof AuthoritySchema>;

export const EVIDENCE_KINDS = [
  "static_facility",
  "schedule_attribute",
  "equipment_status",
  "service_alert",
  "venue_statement",
  "user_report",
  "computed",
  "opening_hours",
  "closure_notice",
] as const;
export const EvidenceKindSchema = z.enum(EVIDENCE_KINDS);
export type EvidenceKind = z.infer<typeof EvidenceKindSchema>;

export const SEGMENT_KINDS = [
  "departure",
  "station_entry",
  "boarding",
  "ride",
  "transfer",
  "station_exit",
  "walk",
  "destination_entrance",
  "destination_facilities",
  /** The path from the arrival point (stop, drop-off) to a specific entrance. */
  "final_approach",
] as const;
export const SegmentKindSchema = z.enum(SEGMENT_KINDS);
export type SegmentKind = z.infer<typeof SegmentKindSchema>;

const isoTime = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), { message: "must be an ISO 8601 timestamp" });

export const RequirementSchema = z
  .object({
    id: z.string().min(1),
    kind: RequirementKindSchema,
    level: LevelSchema,
    params: z.object({ maxMeters: z.number().positive().finite().optional(), minMillimeters: z.number().positive().finite().optional() }).optional(),
  })
  .refine((r) => r.kind !== "max_walk" || (r.params?.maxMeters ?? 0) > 0, {
    message: "max_walk requires params.maxMeters",
    path: ["params", "maxMeters"],
  })
  .refine((r) => r.kind !== "door_width" || (r.params?.minMillimeters ?? 0) > 0, {
    message: "door_width requires params.minMillimeters",
    path: ["params", "minMillimeters"],
  });
export type Requirement = z.infer<typeof RequirementSchema>;

/**
 * Walking distance for a segment. Only provider-supplied figures or a documented estimation
 * method are accepted. Straight-line distance is not a valid basis and the schema rejects it.
 */
export const WalkSchema = z.object({
  meters: z.number().nonnegative().finite().optional(),
  distanceBasis: z.enum(["provider", "documented_estimate"]).optional(),
  method: z.string().min(1).optional(),
});
export type Walk = z.infer<typeof WalkSchema>;

export const SegmentSchema = z
  .object({
    id: z.string().min(1),
    kind: SegmentKindSchema,
    label: z.string().min(1),
    essential: z.boolean().default(true),
    direction: z.enum(["outbound", "return"]).default("outbound"),
    /** Overrides the default table of requirement kinds that apply to this segment kind. */
    applies: z.array(RequirementKindSchema).optional(),
    /** Evidence kinds that must each have a fresh positive observation before a step-free style requirement is supported. */
    requiredEvidence: z.array(EvidenceKindSchema).optional(),
    walk: WalkSchema.optional(),
    coordinates: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) }).optional(),
  })
  .refine((s) => s.walk?.meters === undefined || s.walk.distanceBasis !== undefined, {
    message: "walk.meters needs walk.distanceBasis (provider or documented_estimate)",
    path: ["walk", "distanceBasis"],
  })
  .refine((s) => s.walk?.distanceBasis !== "documented_estimate" || !!s.walk.method, {
    message: "a documented estimate needs walk.method",
    path: ["walk", "method"],
  });
export type Segment = z.infer<typeof SegmentSchema>;
export type SegmentInput = z.input<typeof SegmentSchema>;

export const SourceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  url: z.string().url(),
  authority: AuthoritySchema,
  license: z.string().optional(),
  attribution: z.string().optional(),
});
export type Source = z.infer<typeof SourceSchema>;

export const ObservationSchema = z
  .object({
    id: z.string().min(1),
    segmentId: z.string().min(1),
    requirement: RequirementKindSchema,
    finding: z.enum(["supported", "barrier", "unknown", "source_unavailable"]),
    /**
     * `positive_statement`: the source states the fact.
     * `absence_of_report`: nothing was reported (for example no outage alert). Never counts as support.
     * `failure`: the source could not be read.
     */
    basis: z.enum(["positive_statement", "absence_of_report", "failure"]),
    evidenceKind: EvidenceKindSchema,
    claim: z.string().min(1),
    excerpt: z.string().optional(),
    sourceId: z.string().min(1),
    provenance: ProvenanceSchema,
    retrievedAt: isoTime,
    observedAt: isoTime.optional(),
    failureReason: z.string().optional(),
    /** A documented measurement, for example a door clear width. Compared with the requirement's parameter. */
    measurement: z.object({ value: z.number().positive().finite(), unit: z.literal("mm") }).optional(),
    /**
     * `building`: the source describes the whole venue and names no entrance. It never counts as support for a
     * specific entrance. `entrance`: the source names the entrance it describes.
     */
    scope: z.enum(["entrance", "building"]).optional(),
    /** What kind of physical fact this is, for display only. The engine decides from `requirement` and `finding`. */
    feature: z.enum(["step_free", "ramp", "elevator", "door", "automatic_door", "intercom", "staff_assistance", "opening_hours", "closure", "connection", "location", "door_width", "surface", "parking"]).optional(),
  })
  .refine((o) => (o.finding === "source_unavailable") === (o.basis === "failure"), {
    message: "finding source_unavailable must pair with basis failure",
    path: ["basis"],
  })
  .refine((o) => (o.provenance === "unavailable") === (o.finding === "source_unavailable"), {
    message: "provenance unavailable must pair with finding source_unavailable",
    path: ["provenance"],
  })
  .refine((o) => o.finding !== "unknown" || o.basis !== "positive_statement", {
    message: "an unknown finding cannot be a positive statement",
    path: ["basis"],
  });
export type Observation = z.infer<typeof ObservationSchema>;

export const JourneySchema = z.object({
  id: z.string().min(1),
  /** `entrance` journeys describe one entrance only, so they need no departure segment. */
  scope: z.enum(["journey", "entrance"]).default("journey"),
  label: z.string().min(1),
  city: z.string().min(1),
  segments: z.array(SegmentSchema).min(1),
  /** True when the traveler asked for a return trip, so return segments are required for coverage. */
  returnRequested: z.boolean().default(false),
  transfers: z.number().int().nonnegative().optional(),
  duration: z
    .object({
      minutes: z.number().positive().finite(),
      basis: z.enum(["provider", "documented_estimate"]),
      method: z.string().optional(),
    })
    .optional(),
});
export type Journey = z.infer<typeof JourneySchema>;
export type JourneyInput = z.input<typeof JourneySchema>;

/** `superseded`: design-level support that a current operating-status barrier overrides. */
export type EvidenceRole = "supports" | "contradicts" | "stale" | "unavailable" | "insufficient" | "derived" | "superseded";
export interface EvidenceRef {
  observationId: string;
  role: EvidenceRole;
}

export interface Decision {
  condition: Condition;
  /** Machine-readable. See REASONS in reasons.ts. */
  reasonCode: string;
  /** Plain-language explanation. Never promises future conditions. */
  explanation: string;
}

export interface RequirementAssessment extends Decision {
  segmentId: string;
  requirementId: string;
  kind: RequirementKind;
  level: Level;
  evidence: EvidenceRef[];
}

export interface SegmentAssessment extends Decision {
  segmentId: string;
  label: string;
  segmentKind: SegmentKind;
  direction: "outbound" | "return";
  essential: boolean;
  requirements: RequirementAssessment[];
}

export interface RequirementSummary extends Decision {
  requirementId: string;
  kind: RequirementKind;
  level: Level;
  /** Segments whose result decided this summary. */
  segmentIds: string[];
}

export interface RecheckItem {
  segmentId: string;
  requirementId?: string;
  condition: Condition;
  reasonCode: string;
  action: string;
}

export interface EvidenceIssue {
  observationId: string;
  code: "UNKNOWN_SOURCE" | "UNKNOWN_SEGMENT" | "OBSERVATION_FROM_FUTURE" | "DUPLICATE_OBSERVATION_ID";
  message: string;
}

export interface Assessment extends Decision {
  journeyId: string;
  assessedAt: string;
  engineVersion: string;
  disclaimer: string;
  segments: SegmentAssessment[];
  requirements: RequirementSummary[];
  /** Preferences are reported here and never change `condition`. */
  preferences: Array<Decision & { segmentId: string; requirementId: string; kind: RequirementKind }>;
  recheck: RecheckItem[];
  /** Observations excluded before evaluation, with the reason. */
  issues: EvidenceIssue[];
  /** Count of observations relied on, by provenance class. */
  provenance: Record<Provenance, number>;
}

export const DISCLAIMER =
  "This reflects the information available at the time it was assessed. Real-world conditions can change, so recheck before you travel.";
