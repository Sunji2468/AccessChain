/**
 * AccessBench: a public set of journey and entrance cases with the answer each should get.
 *
 * Every expected answer is written from a stated rule, never copied from the engine's output:
 *   R1 A documented barrier at any part of the path, or a complete set of opening hours that excludes the arrival time, blocks.
 *   R2 Support needs entrance-level evidence for the entrance itself, evidence for the approach, and hours that cover the arrival time.
 *   R3 A statement about the whole building is never accepted for a single entrance.
 *   R4 Missing evidence, and hours that are only partly documented, leave a result unverified. Absence of a report is not proof.
 *   R5 A requirement that is not essential for the trip never changes the result.
 *   R6 Evidence for a requirement that a part of the journey does not need is ignored.
 *   R7 Current-status evidence, such as an equipment outage, overrides design-level support.
 */
import { assessEntrances, assessJourney, entranceSegmentId, type Condition, type Entrance, type Observation, type Requirement, type Source } from "../src/index.js";
import { NOW, SOURCES, STEP_FREE, WHEELCHAIR_VEHICLE, fullSupport, journey, minutesAgo, obs } from "../test/helpers.js";

export interface BenchCase {
  id: string;
  group: "entrance-evidence" | "entrance-choice" | "journey";
  description: string;
  rule: string[];
  expected: Record<string, string | null>;
  run: () => Record<string, string | null>;
}
export interface BenchResult { id: string; group: string; description: string; rule: string[]; expected: Record<string, string | null>; actual: Record<string, string | null>; pass: boolean }

const venueSources: Source[] = [
  { id: "map", name: "Venue map (benchmark source)", url: "https://example.test/map", authority: "official" },
  { id: "hours", name: "Venue hours page (benchmark source)", url: "https://example.test/hours", authority: "official" },
];
const step: Requirement = { id: "step", kind: "step_free", level: "essential" };
const ARRIVAL = { day: 3, time: "11:00" };
let counter = 0;
const eo = (entranceId: string, part: "approach" | "entrance", patch: Partial<Observation>): Observation => ({
  id: `b${String(++counter).padStart(5, "0")}`, segmentId: entranceSegmentId(entranceId, part), requirement: "step_free", finding: "supported", basis: "positive_statement",
  evidenceKind: "venue_statement", claim: "Documented by the venue", sourceId: "map", provenance: "saved", retrievedAt: minutesAgo(30), scope: "entrance", ...patch,
});
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const hoursOf = (windows: Array<{ days: number[]; from: string; to: string }>, coverage: "complete" | "partial") => ({ openingWindows: windows, hoursCoverage: coverage, hoursSourceId: "hours", hoursRetrievedAt: minutesAgo(60) });

type E = "none" | "positive" | "barrier" | "building";
type A = "none" | "positive" | "barrier";
type H = "none" | "covers" | "closed-complete" | "closed-partial" | "other-day-complete" | "other-day-partial";
const E_TEXT: Record<E, string> = { none: "no entrance evidence", positive: "entrance-level support", barrier: "an entrance-level barrier", building: "only a statement about the whole building" };
const A_TEXT: Record<A, string> = { none: "no approach evidence", positive: "a documented step-free approach", barrier: "a documented barrier on the approach" };
const H_TEXT: Record<H, string> = { none: "no hours", covers: "complete hours that cover the arrival", "closed-complete": "complete hours that exclude the arrival time", "closed-partial": "partial hours that do not mention the arrival time", "other-day-complete": "complete hours for other days only", "other-day-partial": "partial hours for other days only" };
const hoursFor = (h: H) => {
  switch (h) {
    case "none": return {};
    case "covers": return hoursOf([{ days: ALL_DAYS, from: "09:00", to: "17:00" }], "complete");
    case "closed-complete": return hoursOf([{ days: ALL_DAYS, from: "13:00", to: "17:00" }], "complete");
    case "closed-partial": return hoursOf([{ days: ALL_DAYS, from: "13:00", to: "17:00" }], "partial");
    case "other-day-complete": return hoursOf([{ days: [1, 2], from: "09:00", to: "17:00" }], "complete");
    case "other-day-partial": return hoursOf([{ days: [1, 2], from: "09:00", to: "17:00" }], "partial");
  }
};
function expectedEntrance(e: E, a: A, h: H): Condition {
  if (e === "barrier" || a === "barrier") return "barrier"; // R1
  if (h === "closed-complete" || h === "other-day-complete") return "barrier"; // R1
  if (e === "positive" && a === "positive" && h === "covers") return "supported"; // R2
  return "unverified"; // R3, R4
}
const statusFor = (c: Condition) => (c === "supported" ? "supported" : c === "barrier" ? "none" : "candidate");
function entranceObservations(e: E, a: A, id = "e"): Observation[] {
  const out: Observation[] = [];
  if (e === "positive") out.push(eo(id, "entrance", {}));
  if (e === "barrier") out.push(eo(id, "entrance", { finding: "barrier", claim: "Documented as not step-free" }));
  if (e === "building") out.push(eo(id, "entrance", { scope: "building", claim: "The venue is wheelchair accessible" }));
  if (a === "positive") out.push(eo(id, "approach", { claim: "Step-free path to this entrance" }));
  if (a === "barrier") out.push(eo(id, "approach", { finding: "barrier", claim: "Stairs on the path to this entrance" }));
  return out;
}
const assess = (entrances: Entrance[], observations: Observation[]) => assessEntrances({ entrances, observations, sources: venueSources, requirements: [step], arrival: ARRIVAL, now: NOW });

const cases: BenchCase[] = [];
for (const e of ["none", "positive", "barrier", "building"] as E[]) for (const a of ["none", "positive", "barrier"] as A[]) for (const h of Object.keys(H_TEXT) as H[]) {
  const want = expectedEntrance(e, a, h);
  const rules = ["R1", "R2", "R3", "R4"].filter((r) => (r === "R1" ? want === "barrier" : r === "R2" ? want === "supported" : r === "R3" ? e === "building" : want === "unverified"));
  cases.push({
    id: `entrance-${e}-${a}-${h}`, group: "entrance-evidence",
    description: `One entrance with ${E_TEXT[e]}, ${A_TEXT[a]} and ${H_TEXT[h]}.`, rule: rules,
    expected: { condition: want, status: statusFor(want) },
    run: () => {
      const r = assess([{ id: "e", venueId: "v", name: "Entrance", kind: "main", ...hoursFor(h) }], entranceObservations(e, a));
      return { condition: r.ranked[0]!.condition, status: r.status };
    },
  });
}
// Two entrances: a main entrance and an alternative.
type S = "barrier" | "unknown" | "partial" | "supported";
const S_TEXT: Record<S, string> = { barrier: "a documented barrier", unknown: "no evidence", partial: "entrance support but nothing on the approach or hours", supported: "full support" };
const full = hoursOf([{ days: ALL_DAYS, from: "09:00", to: "17:00" }], "complete");
const build = (id: string, kind: Entrance["kind"], s: S): { entrance: Entrance; obs: Observation[] } => {
  const entrance: Entrance = { id, venueId: "v", name: `${id} entrance`, kind, ...(s === "supported" ? full : {}) };
  const o: Observation[] = s === "barrier" ? entranceObservations("barrier", "none", id) : s === "partial" ? entranceObservations("positive", "none", id) : s === "supported" ? entranceObservations("positive", "positive", id) : [];
  return { entrance, obs: o };
};
const CHOICE: Array<[S, S, string, string | null]> = [
  ["barrier", "unknown", "candidate", "alt"], ["barrier", "barrier", "none", null], ["barrier", "partial", "candidate", "alt"], ["barrier", "supported", "supported", "alt"],
  ["unknown", "barrier", "candidate", "main"], ["unknown", "partial", "candidate", "alt"], ["unknown", "supported", "supported", "alt"],
  ["partial", "barrier", "candidate", "main"], ["partial", "unknown", "candidate", "main"], ["partial", "supported", "supported", "alt"],
  ["supported", "barrier", "supported", "main"], ["supported", "unknown", "supported", "main"], ["supported", "partial", "supported", "main"],
];
for (const [m, a, status, rec] of CHOICE) {
  cases.push({
    id: `choice-main-${m}-alt-${a}`, group: "entrance-choice",
    description: `The main entrance has ${S_TEXT[m]}. The alternative has ${S_TEXT[a]}.`, rule: ["R1", "R2", "R4"],
    expected: { status, recommended: rec },
    run: () => {
      const mm = build("main", "main", m), aa = build("alt", "secondary", a);
      const r = assess([mm.entrance, aa.entrance], [...mm.obs, ...aa.obs]);
      return { status: r.status, recommended: r.recommendedId === null ? null : r.recommendedId === "main" ? "main" : "alt" };
    },
  });
}
// Whole journeys.
const journeyRun = (observations: Observation[], requirements: Requirement[]) => assessJourney({ journey: journey(), requirements, observations, sources: SOURCES, now: NOW }).condition;
const both = [STEP_FREE, WHEELCHAIR_VEHICLE];
const stepOnly = [STEP_FREE];
const base = fullSupport();
const key = (o: Observation) => `${o.segmentId}/${o.requirement}/${o.evidenceKind}`;
const addCase = (id: string, description: string, rule: string[], expected: Condition, requirements: Requirement[], observations: () => Observation[]) =>
  cases.push({ id: `journey-${id}`, group: "journey", description, rule, expected: { condition: expected }, run: () => ({ condition: journeyRun(observations(), requirements) }) });
addCase("full-step", "Every part has fresh support for a step-free need.", ["R2"], "supported", stepOnly, () => fullSupport());
addCase("full-both", "Every part has fresh support for step-free and wheelchair-vehicle needs.", ["R2"], "supported", both, () => fullSupport());
const removable = base.filter((o) => !(o.segmentId === "entry" && o.evidenceKind === "static_facility"));
for (const o of removable) {
  const needed = o.requirement === "wheelchair_vehicle" ? both : both;
  addCase(`missing-${o.segmentId}-${o.requirement}`.replace(/\//g, "-"), `Both needs apply. The only evidence for ${o.requirement} at "${o.segmentId}" (${o.evidenceKind}) is missing.`, ["R4"], "unverified", needed, () => fullSupport().filter((x) => key(x) !== key(o)));
}
for (const o of base.filter((x) => x.requirement === "wheelchair_vehicle")) {
  addCase(`unneeded-missing-${o.segmentId}`, `Only step-free is essential. The wheelchair-vehicle evidence at "${o.segmentId}" is missing.`, ["R5", "R6"], "supported", stepOnly, () => fullSupport().filter((x) => key(x) !== key(o)));
  addCase(`unneeded-barrier-${o.segmentId}`, `Only step-free is essential. A barrier is documented for wheelchair vehicles at "${o.segmentId}".`, ["R5", "R6"], "supported", stepOnly, () => [...fullSupport(), obs({ segmentId: o.segmentId, requirement: "wheelchair_vehicle", finding: "barrier", claim: "Not wheelchair accessible", sourceId: "gtfs", evidenceKind: "schedule_attribute" })]);
}
const barrierAt: Array<[string, Observation["requirement"], Observation["evidenceKind"], string]> = [
  ["dep", "step_free", "venue_statement", "venue"], ["entry", "step_free", "equipment_status", "equip"], ["board", "step_free", "schedule_attribute", "gtfs"],
  ["board", "wheelchair_vehicle", "schedule_attribute", "gtfs"], ["ride", "wheelchair_vehicle", "schedule_attribute", "gtfs"], ["dest", "step_free", "venue_statement", "venue"],
];
for (const [seg, req, kind, src] of barrierAt) {
  addCase(`barrier-${seg}-${req}`, `A fresh documented barrier for ${req} at "${seg}" while every other part is supported.`, ["R1", "R7"], "barrier", both, () => {
    const keep = fullSupport().filter((x) => !(x.segmentId === seg && x.requirement === req && x.evidenceKind === kind));
    return [...keep, obs({ segmentId: seg, requirement: req, finding: "barrier", claim: "Documented barrier", sourceId: src, evidenceKind: kind })];
  });
}
addCase("outage-over-design", "A static record says the elevator exists, and a current feed says it is out of service.", ["R1", "R7"], "barrier", stepOnly, () => [...fullSupport().filter((x) => !(x.segmentId === "entry" && x.evidenceKind === "equipment_status")), obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", claim: "Elevator out of service", sourceId: "equip", evidenceKind: "equipment_status" })]);
addCase("stale-equipment", "The equipment status was read 3 days ago and nothing newer exists.", ["R4"], "outdated", stepOnly, () => fullSupport().map((x) => (x.segmentId === "entry" && x.evidenceKind === "equipment_status" ? { ...x, retrievedAt: minutesAgo(3 * 24 * 60) } : x)));
addCase("only-design-for-live-segment", "The station entrance has only a static record, and a live equipment reading is required there.", ["R4"], "unverified", stepOnly, () => fullSupport().filter((x) => !(x.segmentId === "entry" && x.evidenceKind === "equipment_status")));
addCase("nothing", "No evidence at all.", ["R4"], "unverified", stepOnly, () => []);

export const CASES: BenchCase[] = cases;
export function runBench(): BenchResult[] {
  return CASES.map((c) => {
    const actual = c.run();
    const pass = Object.keys(c.expected).every((k) => c.expected[k] === actual[k]);
    return { id: c.id, group: c.group, description: c.description, rule: c.rule, expected: c.expected, actual, pass };
  });
}
