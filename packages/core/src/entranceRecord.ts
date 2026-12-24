import { z } from "zod";
import { zodToJsonSchema } from "zod-to-json-schema";
import { EntranceSchema, entranceSegmentId, type Entrance } from "./entrances.js";
import { ObservationSchema, ProvenanceSchema, SourceSchema, type Observation, type RequirementKind, type Source } from "./schema.js";

/**
 * AccessChain Entrance Record 0.1: an open-source PROPOSAL for describing the entrances of a venue,
 * campus or public facility so that navigation agents and venue websites can exchange them.
 * It is not an adopted accessibility standard.
 *
 * A record names entrances, and states facts about each one with the source, time and provenance of every fact.
 * Nothing is inferred: a feature that is not stated is unknown, and unknown never passes a requirement.
 */
export const SCHEMA_VERSION = "0.1";

export const FACT_FEATURES = [
  "step_free", // the entrance can be entered without steps
  "ramp",
  "steps", // steps are present with no step-free alternative at this entrance
  "elevator",
  "door_type", // value: automatic | manual | revolving | sliding
  "door_width", // valueMm
  "intercom", // staff must be called or an intercom used
  "staff_assistance", // staff must open or help
  "surface", // surface condition on the approach
  "approach", // the connecting path from an arrival point
  "parking_connection",
  "transit_connection",
  "closure", // a temporary closure
] as const;
export const FactFeatureSchema = z.enum(FACT_FEATURES);
export type FactFeature = z.infer<typeof FactFeatureSchema>;

export const FactOriginSchema = z.enum(["documented", "venue_reported", "community_report", "independent_review"]);
export type FactOrigin = z.infer<typeof FactOriginSchema>;

const isoTime = z.string().refine((v) => !Number.isNaN(Date.parse(v)), { message: "must be an ISO 8601 timestamp" });

export const EntranceFactSchema = z
  .object({
    id: z.string().min(1),
    entranceId: z.string().min(1),
    feature: FactFeatureSchema,
    /** `supported`: the feature is present and helps. `barrier`: it is absent or blocks. `unknown`: the source says nothing usable. */
    finding: z.enum(["supported", "barrier", "unknown"]),
    claim: z.string().min(1).max(500),
    excerpt: z.string().max(300).optional(),
    /** For door_type: automatic, manual, revolving or sliding. */
    value: z.string().max(60).optional(),
    /** For door_width: the documented clear width in millimeters. */
    valueMm: z.number().positive().finite().optional(),
    /** For intercom and staff_assistance: the instructions as published. */
    instructions: z.string().max(500).optional(),
    /** `building`: the source describes the venue as a whole and names no entrance. Never counts for an entrance. */
    scope: z.enum(["entrance", "building"]).default("entrance"),
    origin: FactOriginSchema.default("documented"),
    sourceId: z.string().min(1),
    provenance: ProvenanceSchema,
    retrievedAt: isoTime,
    observedAt: isoTime.optional(),
  })
  .refine((f) => f.feature !== "door_width" || f.valueMm !== undefined || f.finding === "unknown", { message: "a door_width fact needs valueMm", path: ["valueMm"] });
export type EntranceFact = z.infer<typeof EntranceFactSchema>;

export const EntranceRecordSchema = z.object({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().min(1),
  venue: z.object({ id: z.string().min(1), label: z.string().min(1), city: z.string().optional(), center: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), sourceId: z.string().min(1) }).optional() }),
  entrances: z.array(EntranceSchema).min(1),
  facts: z.array(EntranceFactSchema),
  sources: z.array(SourceSchema).min(1),
  generatedAt: isoTime,
  notes: z.array(z.string()).optional(),
});
export type EntranceRecord = z.infer<typeof EntranceRecordSchema>;

export interface RecordIssue {
  severity: "error" | "warning";
  code: string;
  path: string;
  message: string;
}
export interface RecordValidation {
  ok: boolean;
  record?: EntranceRecord;
  issues: RecordIssue[];
}

/** Structural validation with Zod, then the rules that a schema cannot express. Warnings do not fail a record. */
export function validateEntranceRecord(input: unknown): RecordValidation {
  const parsed = EntranceRecordSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, issues: parsed.error.issues.map((i) => ({ severity: "error" as const, code: "SCHEMA", path: i.path.join("."), message: i.message })) };
  }
  const r = parsed.data;
  const issues: RecordIssue[] = [];
  const err = (code: string, path: string, message: string) => issues.push({ severity: "error", code, path, message });
  const warn = (code: string, path: string, message: string) => issues.push({ severity: "warning", code, path, message });
  const generated = Date.parse(r.generatedAt);
  const sources = new Map(r.sources.map((s) => [s.id, s]));
  const entranceIds = new Set<string>();

  r.entrances.forEach((e, i) => {
    if (entranceIds.has(e.id)) err("DUPLICATE_ENTRANCE_ID", `entrances.${i}.id`, `Entrance id ${e.id} is used twice.`);
    entranceIds.add(e.id);
    if (e.venueId !== r.venue.id) err("VENUE_MISMATCH", `entrances.${i}.venueId`, `Entrance ${e.id} belongs to ${e.venueId}, not ${r.venue.id}.`);
    if (e.location && !sources.has(e.location.sourceId)) err("UNKNOWN_SOURCE", `entrances.${i}.location.sourceId`, `Location source ${e.location.sourceId} is not listed. Coordinates need a source.`);
    if (e.openingWindows?.length && !e.hoursSourceId) err("HOURS_WITHOUT_SOURCE", `entrances.${i}.hoursSourceId`, "Opening windows need hoursSourceId.");
    if (e.hoursSourceId && !sources.has(e.hoursSourceId)) err("UNKNOWN_SOURCE", `entrances.${i}.hoursSourceId`, `Hours source ${e.hoursSourceId} is not listed.`);
    if (e.openingWindows?.length && !e.hoursCoverage) warn("HOURS_COVERAGE_MISSING", `entrances.${i}.hoursCoverage`, "Say whether the hours are complete or partial. Without it, a time outside the windows is treated as undocumented, not closed.");
    e.openingWindows?.forEach((w, j) => {
      const a = w.from.split(":").map(Number) as [number, number];
      const b = w.to.split(":").map(Number) as [number, number];
      if (a[0] * 60 + a[1] >= b[0] * 60 + b[1]) err("WINDOW_ORDER", `entrances.${i}.openingWindows.${j}`, "A window must end after it starts.");
    });
  });
  if (r.venue.center && !sources.has(r.venue.center.sourceId)) err("UNKNOWN_SOURCE", "venue.center.sourceId", "The venue center needs a listed source.");

  const factIds = new Set<string>();
  r.facts.forEach((f, i) => {
    const at = `facts.${i}`;
    if (factIds.has(f.id)) err("DUPLICATE_FACT_ID", `${at}.id`, `Fact id ${f.id} is used twice.`);
    factIds.add(f.id);
    if (!entranceIds.has(f.entranceId)) err("UNKNOWN_ENTRANCE", `${at}.entranceId`, `Fact ${f.id} refers to ${f.entranceId}, which is not in this record.`);
    const src = sources.get(f.sourceId);
    if (!src) err("UNKNOWN_SOURCE", `${at}.sourceId`, `Fact ${f.id} cites source ${f.sourceId}, which is not listed.`);
    if (Date.parse(f.retrievedAt) > generated || (f.observedAt && Date.parse(f.observedAt) > generated)) err("FACT_FROM_FUTURE", at, `Fact ${f.id} is dated after the record was generated.`);
    if (src && f.origin === "community_report" && src.authority !== "user_reported") err("ORIGIN_AUTHORITY", at, "A community report must cite a source whose authority is user_reported, so it cannot count as official evidence.");
    if (src && f.origin === "venue_reported" && src.authority !== "venue_reported") err("ORIGIN_AUTHORITY", at, "A venue-reported fact must cite a source whose authority is venue_reported.");
    if (src && f.origin === "documented" && (src.authority === "user_reported" || src.authority === "venue_reported")) warn("ORIGIN_AUTHORITY", at, "This fact is marked documented but cites a user-reported or venue-reported source.");
    if ((f.feature === "intercom" || f.feature === "staff_assistance") && !f.instructions) warn("INSTRUCTIONS_MISSING", at, "State the published instructions, such as which button to press.");
    if (f.provenance === "synthetic" && !/synthetic|illustrative|fictional|example/i.test(`${src?.name ?? ""} ${f.claim}`)) warn("SYNTHETIC_UNLABELED", at, "A synthetic fact should say so in its source name or claim.");
    if (f.feature === "door_type" && f.finding !== "unknown" && !f.value) err("VALUE_MISSING", `${at}.value`, "A door_type fact needs a value: automatic, manual, revolving or sliding.");
  });
  return { ok: !issues.some((i) => i.severity === "error"), record: issues.some((i) => i.severity === "error") ? undefined : r, issues };
}

interface Mapping {
  part: "entrance" | "approach";
  /** Requirement kinds this feature informs. */
  requirements: RequirementKind[];
  evidenceKind: Observation["evidenceKind"];
  observationFeature?: Observation["feature"];
}
const MAP: Record<FactFeature, Mapping | null> = {
  step_free: { part: "entrance", requirements: ["step_free"], evidenceKind: "venue_statement", observationFeature: "step_free" },
  ramp: { part: "entrance", requirements: ["step_free"], evidenceKind: "venue_statement", observationFeature: "ramp" },
  steps: { part: "entrance", requirements: ["step_free"], evidenceKind: "venue_statement", observationFeature: "step_free" },
  elevator: { part: "entrance", requirements: ["elevator_access", "step_free"], evidenceKind: "venue_statement", observationFeature: "elevator" },
  door_type: { part: "entrance", requirements: ["automatic_door"], evidenceKind: "venue_statement", observationFeature: "automatic_door" },
  door_width: { part: "entrance", requirements: ["door_width"], evidenceKind: "venue_statement", observationFeature: "door_width" },
  intercom: { part: "entrance", requirements: ["independent_entry"], evidenceKind: "venue_statement", observationFeature: "intercom" },
  staff_assistance: { part: "entrance", requirements: ["independent_entry"], evidenceKind: "venue_statement", observationFeature: "staff_assistance" },
  surface: { part: "approach", requirements: ["smooth_surface"], evidenceKind: "venue_statement", observationFeature: "surface" },
  approach: { part: "approach", requirements: ["step_free"], evidenceKind: "venue_statement", observationFeature: "connection" },
  parking_connection: { part: "approach", requirements: ["accessible_parking"], evidenceKind: "venue_statement", observationFeature: "parking" },
  transit_connection: null, // informational: shown, never counted as accessibility evidence
  closure: { part: "entrance", requirements: ["open_at_arrival"], evidenceKind: "closure_notice", observationFeature: "closure" },
};

export interface EngineInput {
  entrances: Entrance[];
  observations: Observation[];
  sources: Source[];
}

/** Turns a validated record into the observations the deterministic engine evaluates. */
export function recordToEngineInput(record: EntranceRecord): EngineInput {
  const observations: Observation[] = [];
  for (const f of record.facts) {
    const m = MAP[f.feature];
    if (!m) continue;
    for (const requirement of m.requirements) {
      // `steps` and a manual door are barriers for the requirements they affect; an `intercom` or `staff_assistance` fact is a barrier to independent entry.
      let finding: Observation["finding"] = f.finding;
      let basis: Observation["basis"] = f.finding === "unknown" ? "absence_of_report" : "positive_statement";
      if (f.feature === "steps") finding = f.finding === "unknown" ? "unknown" : "barrier";
      if (f.feature === "door_type" && f.finding !== "unknown") finding = f.value === "automatic" ? "supported" : "barrier";
      if ((f.feature === "intercom" || f.feature === "staff_assistance") && f.finding !== "unknown") finding = "barrier";
      if (f.feature === "closure") finding = f.finding === "unknown" ? "unknown" : "barrier";
      if (finding === "unknown") basis = "absence_of_report";
      const obs: Observation = {
        id: requirement === m.requirements[0] ? f.id : `${f.id}:${requirement}`,
        segmentId: entranceSegmentId(f.entranceId, m.part),
        requirement,
        finding,
        basis,
        evidenceKind: m.evidenceKind,
        claim: f.instructions && (f.feature === "intercom" || f.feature === "staff_assistance") ? `${f.claim} Instructions: ${f.instructions}` : f.claim,
        sourceId: f.sourceId,
        provenance: f.provenance,
        retrievedAt: f.retrievedAt,
        scope: f.scope,
        ...(m.observationFeature ? { feature: m.observationFeature } : {}),
        ...(f.excerpt ? { excerpt: f.excerpt } : {}),
        ...(f.observedAt ? { observedAt: f.observedAt } : {}),
        ...(f.feature === "door_width" && f.valueMm ? { measurement: { value: f.valueMm, unit: "mm" as const } } : {}),
      };
      observations.push(ObservationSchema.parse(obs));
    }
  }
  return { entrances: record.entrances, observations, sources: record.sources };
}

/** JSON Schema (draft-07) for an entrance record, generated from the Zod definition so the two never drift. */
export function entranceRecordJsonSchema(): object {
  return zodToJsonSchema(EntranceRecordSchema, { name: "AccessChainEntranceRecord", $refStrategy: "none" }) as object;
}
