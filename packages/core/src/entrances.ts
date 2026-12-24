import { z } from "zod";
import { assessJourney } from "./evaluate.js";
import {
  SEVERITY,
  type Assessment,
  type Condition,
  type Observation,
  type Requirement,
  type SegmentInput,
  type Source,
} from "./schema.js";

/**
 * Entrance-level model (open-source proposal, not a standard).
 * An entrance is its own record. A building's accessibility designation is never applied to it.
 */
const HHMM = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$|^24:00$/, "HH:MM, 24-hour clock");

export const OpeningWindowSchema = z.object({
  /** 0 is Sunday through 6 is Saturday. */
  days: z.array(z.number().int().min(0).max(6)).min(1),
  from: HHMM,
  to: HHMM,
});
export type OpeningWindow = z.infer<typeof OpeningWindowSchema>;

export const EntranceSchema = z.object({
  /** Stable identifier, unique within the venue. */
  id: z.string().min(1),
  venueId: z.string().min(1),
  name: z.string().min(1),
  kind: z.enum(["main", "secondary", "transit", "service", "other"]),
  levelOrFloor: z.string().optional(),
  description: z.string().optional(),
  /** Coordinates only where a source supplies them. Never guessed. */
  location: z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180), basis: z.enum(["osm", "official", "survey"]), sourceId: z.string().min(1) }).optional(),
  /** Documented time windows when this entrance is available. */
  openingWindows: z.array(OpeningWindowSchema).optional(),
  /**
   * `complete`: the source states all the hours, so a time outside the windows means closed.
   * `partial`: the source names only some times, so a time outside them is simply undocumented.
   */
  hoursCoverage: z.enum(["complete", "partial"]).optional(),
  hoursSourceId: z.string().optional(),
  hoursRetrievedAt: z.string().optional(),
  /** Documented connections. Free text from a source, never a derived route. */
  connections: z.object({ transit: z.array(z.string()).optional(), pickupDropoff: z.string().optional(), walkways: z.string().optional() }).optional(),
});
export type Entrance = z.infer<typeof EntranceSchema>;

export const VenueEntrancesSchema = z.object({
  venueId: z.string().min(1),
  label: z.string().min(1),
  entrances: z.array(EntranceSchema).min(1),
});
export type VenueEntrances = z.infer<typeof VenueEntrancesSchema>;

export const entranceSegmentId = (entranceId: string, part: "approach" | "entrance") => `ent.${entranceId}.${part}`;

export type OpenState = "open" | "closed" | "unknown";
export interface OpeningCheck {
  state: OpenState;
  explanation: string;
}

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number) as [number, number];
  return h * 60 + m;
}

/** Whether a documented window set covers an arrival given as local date-time parts. Deterministic and timezone-free. */
export function checkOpening(entrance: Entrance, arrival: { day: number; time: string }): OpeningCheck {
  const windows = entrance.openingWindows;
  if (!windows || windows.length === 0) return { state: "unknown", explanation: "No opening hours are documented for this entrance." };
  const t = minutesOf(arrival.time);
  const inside = windows.some((w) => w.days.includes(arrival.day) && t >= minutesOf(w.from) && t < minutesOf(w.to));
  if (inside) return { state: "open", explanation: `A documented window covers ${arrival.time}.` };
  if (entrance.hoursCoverage === "complete") return { state: "closed", explanation: `The documented hours do not include ${arrival.time} on that day.` };
  return { state: "unknown", explanation: `The source names only some times when this entrance is available, and ${arrival.time} is not among them. Its hours at that time are not documented.` };
}

/** The opening-hours observation for an entrance at a planned arrival, or none when no hours are documented. */
export function openingObservations(entrance: Entrance, segmentId: string, arrival: { day: number; time: string }, nowIso: string): Observation[] {
  if (!entrance.openingWindows?.length || !entrance.hoursSourceId) return [];
  const opening = checkOpening(entrance, arrival);
  const base = { id: `hours.${entrance.id}`, segmentId, requirement: "open_at_arrival" as const, evidenceKind: "opening_hours" as const, sourceId: entrance.hoursSourceId, provenance: "saved" as const, retrievedAt: entrance.hoursRetrievedAt ?? nowIso, feature: "opening_hours" as const, scope: "entrance" as const };
  if (opening.state === "open") return [{ ...base, finding: "supported", basis: "positive_statement", claim: opening.explanation }];
  if (opening.state === "closed") return [{ ...base, finding: "barrier", basis: "positive_statement", claim: opening.explanation }];
  return [{ ...base, finding: "unknown", basis: "absence_of_report", claim: opening.explanation }];
}

export interface EntranceInput {
  entrances: Entrance[];
  /** Observations whose segmentId is entranceSegmentId(entrance.id, "entrance" | "approach"). */
  observations: Observation[];
  sources: Source[];
  requirements: Requirement[];
  /** Planned arrival as local date-time parts. */
  arrival: { day: number; time: string };
  /** When the evidence is assessed. */
  now: Date | string;
  /** Entrance kinds the traveler does not want to use (for example service entrances). They are listed and judged but never recommended. */
  excludeKinds?: Array<Entrance["kind"]>;
  freshness?: Parameters<typeof assessJourney>[0]["freshness"];
}

export interface EntranceAssessment {
  entranceId: string;
  name: string;
  kind: Entrance["kind"];
  condition: Condition;
  reasonCode: string;
  explanation: string;
  assessment: Assessment;
  opening: OpeningCheck;
  /** Items still to confirm before relying on this entrance. */
  outstanding: string[];
  /** True when the traveler's preferences exclude this kind of entrance. */
  excluded: boolean;
}

export interface EntranceChoice {
  /** Always ordered best to worst by condition, then by what is left to confirm. */
  ranked: EntranceAssessment[];
  /** `supported`: every essential requirement has current support. `candidate`: best available but not fully supported. `none`: every entrance is blocked. */
  status: "supported" | "candidate" | "none";
  recommendedId: string | null;
  /** Why the primary (main) entrance does not meet the requirements, when it does not. */
  primaryProblem: { entranceId: string; explanation: string } | null;
  summary: string;
}

const OPEN_REQ: Requirement = { id: "open_at_arrival", kind: "open_at_arrival", level: "essential" };

function requirementsFor(user: Requirement[]): Requirement[] {
  const keep = user.filter((r) => ["step_free", "avoid_stairs", "elevator_access", "independent_entry", "max_walk", "rest_opportunity", "smooth_surface", "accessible_parking", "door_width", "automatic_door"].includes(r.kind));
  return keep.some((r) => r.kind === "open_at_arrival") ? keep : [...keep, OPEN_REQ];
}

export function assessEntrances(input: EntranceInput): EntranceChoice {
  const requirements = requirementsFor(input.requirements);
  const ranked: EntranceAssessment[] = input.entrances.map((entrance) => {
    const approachId = entranceSegmentId(entrance.id, "approach");
    const entranceSeg = entranceSegmentId(entrance.id, "entrance");
    const segments: SegmentInput[] = [
      { id: approachId, kind: "final_approach", label: `Path to ${entrance.name}`, essential: true },
      { id: entranceSeg, kind: "destination_entrance", label: entrance.name, essential: true },
    ];
    const opening = checkOpening(entrance, input.arrival);
    const hours = openingObservations(entrance, entranceSeg, input.arrival, new Date(input.now).toISOString());
    const assessment = assessJourney({
      journey: { id: `entrance.${entrance.id}`, label: entrance.name, city: "entrance", scope: "entrance", segments },
      requirements,
      observations: [...input.observations.filter((o) => o.segmentId === approachId || o.segmentId === entranceSeg), ...hours],
      sources: input.sources,
      now: input.now,
      freshness: input.freshness,
    });
    const outstanding = assessment.segments.flatMap((s) => s.requirements).filter((r) => r.condition !== "supported" && r.condition !== "barrier").map((r) => `${r.kind.replace(/_/g, " ")}: ${r.explanation}`);
    return { entranceId: entrance.id, name: entrance.name, kind: entrance.kind, condition: assessment.condition, reasonCode: assessment.reasonCode, explanation: assessment.explanation, assessment, opening, outstanding, excluded: (input.excludeKinds ?? []).includes(entrance.kind) };
  });

  ranked.sort((a, b) => Number(a.excluded) - Number(b.excluded) || SEVERITY[a.condition] - SEVERITY[b.condition] || a.outstanding.length - b.outstanding.length || a.name.localeCompare(b.name));

  const primary = input.entrances.find((e) => e.kind === "main") ?? input.entrances[0];
  const primaryRes = primary ? ranked.find((r) => r.entranceId === primary.id) : undefined;
  const primaryProblem = primaryRes && primaryRes.condition !== "supported" ? { entranceId: primaryRes.entranceId, explanation: primaryRes.assessment.segments.flatMap((s) => s.requirements).find((r) => r.condition === primaryRes.condition)?.explanation ?? primaryRes.explanation } : null;

  const best = ranked.find((r) => !r.excluded);
  let status: EntranceChoice["status"] = "none";
  let recommendedId: string | null = null;
  let summary = "Every documented entrance has a recorded barrier for your requirements.";
  if (best && best.condition === "supported") {
    status = "supported";
    recommendedId = best.entranceId;
    summary = `${best.name} has current supporting evidence for each of your requirements. Conditions can change, so check before you go.`;
  } else if (best && best.condition !== "barrier") {
    status = "candidate";
    recommendedId = best.entranceId;
    summary = `Best documented option: ${best.name}. It is not fully supported yet. Still to confirm: ${best.outstanding.length} item${best.outstanding.length === 1 ? "" : "s"}.`;
  }
  return { ranked, status, recommendedId, primaryProblem, summary };
}
