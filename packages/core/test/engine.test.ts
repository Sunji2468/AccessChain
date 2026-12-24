import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { assessJourney, type Observation, type Requirement } from "../src/index.js";
import { NOW, SOURCES, STEP_FREE, WHEELCHAIR_VEHICLE, daysAgo, fullSupport, journey, minutesAgo, obs } from "./helpers.js";

const reqs: Requirement[] = [STEP_FREE, WHEELCHAIR_VEHICLE];

function run(observations: Observation[], opts: Partial<Parameters<typeof assessJourney>[0]> = {}) {
  return assessJourney({ journey: journey(), requirements: reqs, observations, sources: SOURCES, now: NOW, ...opts });
}
function seg(a: ReturnType<typeof run>, id: string) {
  return a.segments.find((s) => s.segmentId === id)!;
}

describe("supported journey", () => {
  it("is supported only when every essential requirement has fresh adequate evidence", () => {
    const a = run(fullSupport());
    expect(a.condition).toBe("supported");
    expect(a.reasonCode).toBe("JOURNEY_SUPPORTED");
    expect(a.segments.every((s) => s.condition === "supported")).toBe(true);
    expect(a.recheck).toEqual([]);
  });

  it("records evidence references for every supported requirement", () => {
    const a = run(fullSupport());
    for (const s of a.segments) for (const r of s.requirements) expect(r.evidence.length).toBeGreaterThan(0);
  });
});

describe("known barrier", () => {
  it("blocks the journey and names the segment (R3.2)", () => {
    const barrier = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service" });
    const a = run([...fullSupport().filter((o) => !(o.segmentId === "entry" && o.evidenceKind === "equipment_status")), barrier]);
    expect(a.condition).toBe("barrier");
    expect(a.reasonCode).toBe("JOURNEY_BLOCKED");
    expect(seg(a, "entry").condition).toBe("barrier");
    expect(seg(a, "entry").requirements[0]?.evidence).toContainEqual({ observationId: barrier.id, role: "contradicts" });
    expect(a.explanation).toContain("Station entrance");
  });

  it("does not block on a barrier for a requirement the user did not select", () => {
    const noSeats = obs({ segmentId: "dest", requirement: "rest_opportunity", finding: "barrier", claim: "No seating" });
    const a = run([...fullSupport(), noSeats]);
    expect(a.condition).toBe("supported");
  });

  it("does not block on a barrier in a non-essential segment", () => {
    const j = journey({ segments: [...journey().segments, { id: "opt", kind: "walk", label: "Optional detour", essential: false }] });
    const b = obs({ segmentId: "opt", requirement: "step_free", finding: "barrier", claim: "Stairs only" });
    const a = assessJourney({ journey: j, requirements: reqs, observations: [...fullSupport(), b], sources: SOURCES, now: NOW });
    expect(a.condition).toBe("supported");
    expect(a.segments.find((s) => s.segmentId === "opt")?.condition).toBe("barrier");
  });
});

describe("missing evidence", () => {
  it("leaves the journey unverified when one essential requirement has no evidence (R3.3)", () => {
    const a = run(fullSupport().filter((o) => o.segmentId !== "dest"));
    expect(a.condition).toBe("unverified");
    expect(seg(a, "dest").reasonCode).toBe("NO_EVIDENCE");
    expect(a.recheck.some((r) => r.segmentId === "dest")).toBe(true);
  });

  it("treats absence of a report as no evidence of support (R3.8)", () => {
    const absence = obs({ segmentId: "dest", requirement: "step_free", finding: "unknown", basis: "absence_of_report", claim: "No outage listed", evidenceKind: "service_alert" });
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest"), absence]);
    expect(seg(a, "dest").reasonCode).toBe("ABSENCE_NOT_PROOF");
    expect(a.condition).toBe("unverified");
  });

  it("does not accept a user report as the only support (R3.7)", () => {
    const user = obs({ segmentId: "dest", requirement: "step_free", sourceId: "rider", evidenceKind: "user_report", claim: "Rider says entrance is level" });
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest"), user]);
    expect(seg(a, "dest").reasonCode).toBe("USER_REPORT_ONLY");
    expect(a.condition).toBe("unverified");
  });

  it("does not treat a missing equipment-status observation as a working elevator", () => {
    const a = run(fullSupport().filter((o) => o.evidenceKind !== "equipment_status"));
    expect(seg(a, "entry").reasonCode).toBe("REQUIRED_EVIDENCE_MISSING");
    expect(a.condition).toBe("unverified");
  });
});

describe("current status versus design-level support", () => {
  it("treats an outage as a barrier, not a conflict, even when the station is documented as step-free", () => {
    const outage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service" });
    const designed = fullSupport().filter((o) => o.evidenceKind !== "equipment_status");
    const a = run([...designed, outage]);
    const r = seg(a, "entry").requirements[0]!;
    expect(r.condition).toBe("barrier");
    expect(r.explanation).toContain("documented as available in general");
    expect(r.evidence.some((e) => e.role === "superseded")).toBe(true);
  });

  it("still reports a conflict when two current-status sources disagree", () => {
    const outage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "service_alert", claim: "Alert: elevator out of service" });
    const a = run([...fullSupport(), outage]);
    expect(seg(a, "entry").requirements[0]?.reasonCode).toBe("SOURCE_CONFLICT");
  });

  it("still reports a conflict when two design-level sources disagree", () => {
    const doc = obs({ segmentId: "dest", requirement: "step_free", finding: "barrier", sourceId: "gtfs", evidenceKind: "static_facility", claim: "Entrance has stairs only" });
    const a = run([...fullSupport(), doc]);
    expect(seg(a, "dest").requirements[0]?.reasonCode).toBe("SOURCE_CONFLICT");
  });
});

describe("newer reading from the same source", () => {
  it("supersedes the older reading and keeps it visible as superseded evidence", () => {
    const older = obs({ segmentId: "entry", requirement: "step_free", sourceId: "equip", evidenceKind: "equipment_status", claim: "In service", retrievedAt: minutesAgo(20) });
    const newer = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Out of service", retrievedAt: minutesAgo(2) });
    const rest = fullSupport().filter((o) => o.evidenceKind !== "equipment_status");
    const a = run([...rest, older, newer]);
    const r = seg(a, "entry").requirements[0]!;
    expect(r.condition).toBe("barrier");
    expect(r.evidence).toContainEqual({ observationId: older.id, role: "superseded" });
  });

  it("lets a newer working reading replace an older outage", () => {
    const older = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Out of service", retrievedAt: minutesAgo(20) });
    const newer = obs({ segmentId: "entry", requirement: "step_free", sourceId: "equip", evidenceKind: "equipment_status", claim: "In service", retrievedAt: minutesAgo(2) });
    const rest = fullSupport().filter((o) => o.evidenceKind !== "equipment_status");
    expect(run([...rest, older, newer]).condition).toBe("supported");
  });

  it("keeps a source that contradicts itself at the same instant as a conflict", () => {
    const t = minutesAgo(5);
    const a1 = obs({ segmentId: "dest", requirement: "step_free", sourceId: "venue", evidenceKind: "venue_statement", claim: "Step-free entrance", retrievedAt: t });
    const a2 = obs({ segmentId: "dest", requirement: "step_free", finding: "barrier", sourceId: "venue", evidenceKind: "venue_statement", claim: "Entrance has steps", retrievedAt: t });
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest"), a1, a2]);
    expect(seg(a, "dest").requirements[0]?.reasonCode).toBe("SOURCE_CONFLICT");
  });
});

describe("traveler's own confirmation", () => {
  const self = { id: "me", name: "Traveler (self-attested)", url: "https://example.test/me", authority: "self_attested" as const };
  it("counts for the departure segment only", () => {
    const dep = obs({ segmentId: "dep", requirement: "step_free", sourceId: "me", evidenceKind: "user_report", claim: "Traveler confirms a level exit" });
    const elsewhere = obs({ segmentId: "dest", requirement: "step_free", sourceId: "me", evidenceKind: "user_report", claim: "Traveler says it is fine" });
    const rest = fullSupport().filter((o) => o.segmentId !== "dep" && o.segmentId !== "dest");
    const a = assessJourney({ journey: journey(), requirements: reqs, observations: [...rest, dep, elsewhere], sources: [...SOURCES, self], now: NOW });
    expect(seg(a, "dep").condition).toBe("supported");
    expect(seg(a, "dest").reasonCode).toBe("USER_REPORT_ONLY");
  });
});

describe("required evidence that is only an absence of report", () => {
  it("cites the reading that was checked, as insufficient evidence", () => {
    const absence = obs({ segmentId: "entry", requirement: "step_free", finding: "unknown", basis: "absence_of_report", sourceId: "equip", evidenceKind: "equipment_status", claim: "No outage listed" });
    const a = run([...fullSupport().filter((o) => o.evidenceKind !== "equipment_status"), absence]);
    const r = seg(a, "entry").requirements[0]!;
    expect(r.reasonCode).toBe("REQUIRED_EVIDENCE_MISSING");
    expect(r.evidence).toContainEqual({ observationId: absence.id, role: "insufficient" });
  });
});

describe("a failed read", () => {
  it("does not erase an earlier fresh barrier from the same source", () => {
    const outage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service", retrievedAt: minutesAgo(10) });
    const failed = obs({ segmentId: "entry", requirement: "step_free", finding: "source_unavailable", basis: "failure", provenance: "unavailable", sourceId: "equip", evidenceKind: "equipment_status", failureReason: "timeout", claim: "Feed unreadable", retrievedAt: minutesAgo(1) });
    const rest = fullSupport().filter((o) => o.evidenceKind !== "equipment_status");
    expect(run([...rest, outage, failed]).condition).toBe("barrier");
  });

  it("does not erase an earlier fresh working reading either", () => {
    const failed = obs({ segmentId: "entry", requirement: "step_free", finding: "source_unavailable", basis: "failure", provenance: "unavailable", sourceId: "equip", evidenceKind: "equipment_status", failureReason: "timeout", claim: "Feed unreadable", retrievedAt: minutesAgo(1) });
    const a = run([...fullSupport(), failed]);
    expect(seg(a, "entry").condition).toBe("supported");
  });
});

describe("conflicting sources", () => {
  const supportOfficial = obs({ segmentId: "dest", requirement: "step_free", sourceId: "venue", evidenceKind: "venue_statement", claim: "Step-free main entrance" });
  const reportedBarrier = obs({ segmentId: "dest", requirement: "step_free", finding: "barrier", sourceId: "rider", evidenceKind: "user_report", claim: "Main door has a step", retrievedAt: minutesAgo(60) });

  it("exposes the conflict and chooses neither side (R3.4)", () => {
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest"), supportOfficial, reportedBarrier]);
    expect(a.condition).toBe("conflicting");
    const r = seg(a, "dest").requirements[0]!;
    expect(r.reasonCode).toBe("SOURCE_CONFLICT");
    expect(r.evidence.map((e) => e.observationId).sort()).toEqual([supportOfficial.id, reportedBarrier.id].sort());
    expect(r.explanation).toContain("Neither was chosen");
  });

  it("ranks a conflict below a confirmed barrier elsewhere", () => {
    const hardBarrier = obs({ segmentId: "ride", requirement: "wheelchair_vehicle", finding: "barrier", claim: "Vehicle has no ramp" });
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest" && o.segmentId !== "ride"), supportOfficial, reportedBarrier, hardBarrier]);
    expect(a.condition).toBe("barrier");
  });
});

describe("freshness", () => {
  it("accepts evidence exactly at its limit and rejects one millisecond past it (R3.5)", () => {
    const atLimit = fullSupport().map((o) => (o.evidenceKind === "equipment_status" ? { ...o, retrievedAt: minutesAgo(30) } : o));
    expect(run(atLimit).condition).toBe("supported");
    const past = fullSupport().map((o) =>
      o.evidenceKind === "equipment_status" ? { ...o, retrievedAt: new Date(new Date(NOW).getTime() - 30 * 60_000 - 1).toISOString() } : o,
    );
    const a = run(past);
    expect(a.condition).toBe("outdated");
    expect(seg(a, "entry").reasonCode).toBe("REQUIRED_EVIDENCE_STALE");
  });

  it("states the age and the threshold", () => {
    const stale = fullSupport().filter((o) => o.segmentId !== "dest");
    stale.push(obs({ segmentId: "dest", requirement: "step_free", sourceId: "venue", evidenceKind: "venue_statement", retrievedAt: daysAgo(500) }));
    const a = run(stale);
    expect(seg(a, "dest").reasonCode).toBe("EVIDENCE_STALE");
    expect(seg(a, "dest").explanation).toMatch(/500 days old/);
    expect(seg(a, "dest").explanation).toMatch(/365 days/);
  });

  it("uses observedAt over retrievedAt", () => {
    const o = fullSupport().map((x) => (x.evidenceKind === "equipment_status" ? { ...x, retrievedAt: minutesAgo(1), observedAt: minutesAgo(120) } : x));
    expect(run(o).condition).toBe("outdated");
  });

  it("accepts a custom policy", () => {
    const a = run(fullSupport(), { freshness: { equipment_status: 5 * 60_000 } });
    expect(a.condition).toBe("outdated");
  });

  it("ignores an old failure and falls back to the other findings", () => {
    const oldFailure = obs({ segmentId: "dest", requirement: "step_free", finding: "source_unavailable", basis: "failure", provenance: "unavailable", failureReason: "timeout", evidenceKind: "venue_statement", retrievedAt: daysAgo(400) });
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest"), oldFailure]);
    expect(seg(a, "dest").reasonCode).toBe("NO_EVIDENCE");
  });

  it("keeps a recent barrier from being outdated by a stale support of another kind", () => {
    const barrier = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service", retrievedAt: minutesAgo(5) });
    const a = run([...fullSupport().filter((o) => o.evidenceKind !== "equipment_status"), barrier]);
    expect(a.condition).toBe("barrier");
  });
});

describe("stale barrier handling", () => {
  it("does not let a newer stale barrier be overridden by older static support", () => {
    // Static facility support is 100 days old (fresh for 365 days). An outage was seen 2 hours ago
    // (stale for equipment status, but newer than the support). It must trigger a recheck.
    const staleOutage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service", retrievedAt: minutesAgo(120) });
    const oldSupport = obs({ segmentId: "entry", requirement: "step_free", sourceId: "gtfs", evidenceKind: "static_facility", retrievedAt: daysAgo(100) });
    const rest = fullSupport().filter((o) => o.segmentId !== "entry");
    const a = run([...rest, staleOutage, oldSupport]);
    expect(seg(a, "entry").reasonCode).toBe("STALE_BARRIER_NEWER_THAN_SUPPORT");
    expect(a.condition).toBe("outdated");
  });

  it("lets newer fresh equipment support replace an older stale barrier", () => {
    const staleOutage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", retrievedAt: minutesAgo(300) });
    const a = run([...fullSupport(), staleOutage]);
    expect(a.condition).toBe("supported");
  });
});

describe("unavailable sources", () => {
  const failure = obs({ segmentId: "dest", requirement: "step_free", finding: "source_unavailable", basis: "failure", provenance: "unavailable", failureReason: "HTTP 503", sourceId: "venue", evidenceKind: "venue_statement", claim: "Source could not be read" });

  it("records the failure and does not invent a replacement (R3.6)", () => {
    const a = run([...fullSupport().filter((o) => o.segmentId !== "dest"), failure]);
    expect(seg(a, "dest").reasonCode).toBe("SOURCE_UNAVAILABLE");
    expect(seg(a, "dest").explanation).toContain("HTTP 503");
    expect(a.condition).toBe("unavailable");
    expect(a.provenance.unavailable).toBe(1);
  });

  it("reports unavailable equipment status when the segment depends on it", () => {
    const equipFail = obs({ segmentId: "entry", requirement: "step_free", finding: "source_unavailable", basis: "failure", provenance: "unavailable", sourceId: "equip", evidenceKind: "equipment_status", failureReason: "timeout", claim: "Feed could not be read" });
    const a = run([...fullSupport().filter((o) => o.evidenceKind !== "equipment_status"), equipFail]);
    expect(seg(a, "entry").reasonCode).toBe("REQUIRED_EVIDENCE_UNAVAILABLE");
  });
});

describe("walking distance", () => {
  const walkReq: Requirement = { id: "r-walk", kind: "max_walk", level: "essential", params: { maxMeters: 400 } };
  const base = journey({
    segments: [
      { id: "dep", kind: "departure", label: "Leave home", essential: true },
      { id: "walk1", kind: "walk", label: "Walk to station", essential: true, walk: { meters: 350, distanceBasis: "provider" } },
      { id: "dest", kind: "destination_entrance", label: "Venue entrance", essential: true },
    ],
  });

  it("supports a provider-sourced distance within the limit", () => {
    const a = assessJourney({ journey: base, requirements: [walkReq], observations: [], sources: SOURCES, now: NOW });
    const s = a.segments.find((x) => x.segmentId === "walk1")!;
    expect(s.condition).toBe("supported");
    expect(s.requirements[0]?.reasonCode).toBe("WALK_WITHIN_LIMIT");
  });

  it("flags a distance over the limit as a barrier", () => {
    const j = journey({ ...base, segments: base.segments.map((s) => (s.id === "walk1" ? { ...s, walk: { meters: 520, distanceBasis: "provider" as const } } : s)) });
    const a = assessJourney({ journey: j, requirements: [walkReq], observations: [], sources: SOURCES, now: NOW });
    expect(a.segments.find((x) => x.segmentId === "walk1")?.reasonCode).toBe("WALK_EXCEEDS_LIMIT");
    expect(a.condition).toBe("barrier");
  });

  it("is unverified when the distance is unknown and never guesses (R3.14)", () => {
    const j = journey({ ...base, segments: base.segments.map((s) => (s.id === "walk1" ? { id: "walk1", kind: "walk" as const, label: "Walk to station", essential: true } : s)) });
    const a = assessJourney({ journey: j, requirements: [walkReq], observations: [], sources: SOURCES, now: NOW });
    expect(a.segments.find((x) => x.segmentId === "walk1")?.reasonCode).toBe("WALK_DISTANCE_UNKNOWN");
  });

  it("rejects a distance with no basis, so straight-line figures cannot enter", () => {
    const j = journey({ ...base, segments: base.segments.map((s) => (s.id === "walk1" ? { id: "walk1", kind: "walk" as const, label: "Walk", essential: true, walk: { meters: 100 } } : s)) });
    expect(() => assessJourney({ journey: j, requirements: [walkReq], observations: [], sources: SOURCES, now: NOW })).toThrow(ZodError);
    const straight = { ...base, segments: base.segments.map((s) => (s.id === "walk1" ? { id: "walk1", kind: "walk" as const, label: "Walk", essential: true, walk: { meters: 100, distanceBasis: "straight_line" } } : s)) };
    expect(() => assessJourney({ journey: straight as never, requirements: [walkReq], observations: [], sources: SOURCES, now: NOW })).toThrow(ZodError);
  });

  it("requires a method for a documented estimate", () => {
    const j = journey({ ...base, segments: base.segments.map((s) => (s.id === "walk1" ? { id: "walk1", kind: "walk" as const, label: "Walk", essential: true, walk: { meters: 100, distanceBasis: "documented_estimate" as const } } : s)) });
    expect(() => assessJourney({ journey: j, requirements: [walkReq], observations: [], sources: SOURCES, now: NOW })).toThrow(ZodError);
  });

  it("requires maxMeters on a max_walk requirement", () => {
    expect(() => assessJourney({ journey: base, requirements: [{ id: "bad", kind: "max_walk", level: "essential" }], observations: [], sources: SOURCES, now: NOW })).toThrow(ZodError);
  });
});

describe("preferences", () => {
  it("reports an unmet preference without changing the journey condition (R3.13)", () => {
    const pref: Requirement = { id: "p-rest", kind: "rest_opportunity", level: "preference" };
    const j = journey({ segments: [...journey().segments, { id: "wk", kind: "walk", label: "Walk to venue", essential: true }] });
    const extra = [obs({ segmentId: "wk", requirement: "step_free", sourceId: "gtfs", claim: "Level sidewalk documented" }), obs({ segmentId: "wk", requirement: "rest_opportunity", finding: "barrier", claim: "No benches on this block" })];
    const a = assessJourney({ journey: j, requirements: [...reqs, pref], observations: [...fullSupport(), ...extra], sources: SOURCES, now: NOW });
    expect(a.condition).toBe("supported");
    expect(a.preferences).toContainEqual(expect.objectContaining({ requirementId: "p-rest", condition: "barrier", segmentId: "wk" }));
  });
});

describe("coverage", () => {
  it("is unverified when no destination entrance is recorded", () => {
    const j = journey({ segments: journey().segments.filter((s) => s.id !== "dest") });
    const a = assessJourney({ journey: j, requirements: reqs, observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(a.condition).toBe("unverified");
    expect(a.reasonCode).toBe("INCOMPLETE_COVERAGE");
    expect(a.explanation).toContain("destination entrance");
  });

  it("requires return segments when a return trip was requested", () => {
    const a = assessJourney({ journey: journey({ returnRequested: true }), requirements: reqs, observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(a.condition).toBe("unverified");
    expect(a.explanation).toContain("return");
  });

  it("assesses return segments like any other", () => {
    const j = journey({
      returnRequested: true,
      segments: [...journey().segments, { id: "ret-board", kind: "boarding", label: "Board return train", essential: true, direction: "return" }],
    });
    const ev = [...fullSupport(), obs({ segmentId: "ret-board", requirement: "step_free", claim: "Level boarding" }), obs({ segmentId: "ret-board", requirement: "wheelchair_vehicle", claim: "Wheelchair accessible vehicle" })];
    expect(assessJourney({ journey: j, requirements: reqs, observations: ev, sources: SOURCES, now: NOW }).condition).toBe("supported");
    const blocked = [...ev.filter((o) => o.segmentId !== "ret-board"), obs({ segmentId: "ret-board", requirement: "step_free", finding: "barrier", claim: "Gap too wide" }), obs({ segmentId: "ret-board", requirement: "wheelchair_vehicle", claim: "Wheelchair accessible vehicle" })];
    expect(assessJourney({ journey: j, requirements: reqs, observations: blocked, sources: SOURCES, now: NOW }).condition).toBe("barrier");
  });

  it("does not call a journey supported for a requirement no segment carries", () => {
    const restroom: Requirement = { id: "r-wc", kind: "accessible_restroom", level: "essential" };
    const a = assessJourney({ journey: journey(), requirements: [...reqs, restroom], observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(a.condition).toBe("unverified");
    expect(a.requirements.find((r) => r.requirementId === "r-wc")?.reasonCode).toBe("INCOMPLETE_COVERAGE");
  });

  it("reports no requirements as unassessed rather than supported", () => {
    const a = assessJourney({ journey: journey(), requirements: [], observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(a.condition).toBe("unverified");
    expect(a.reasonCode).toBe("NO_REQUIREMENTS_SELECTED");
  });
});

describe("evidence validation", () => {
  it("excludes and reports observations it cannot rely on", () => {
    const unknownSource = obs({ segmentId: "dest", requirement: "step_free", sourceId: "nope" });
    const unknownSegment = obs({ segmentId: "zzz", requirement: "step_free" });
    const future = obs({ segmentId: "dest", requirement: "step_free", retrievedAt: "2030-01-01T00:00:00Z" });
    const dup = obs({ segmentId: "dest", requirement: "step_free", id: "dup" });
    const a = run([...fullSupport(), unknownSource, unknownSegment, future, dup, { ...dup }]);
    expect(a.issues.map((i) => i.code).sort()).toEqual(["DUPLICATE_OBSERVATION_ID", "OBSERVATION_FROM_FUTURE", "UNKNOWN_SEGMENT", "UNKNOWN_SOURCE"]);
  });

  it("rejects structurally invalid observations", () => {
    const bad = { ...obs({ segmentId: "dest", requirement: "step_free" }), finding: "supported", basis: "failure" } as Observation;
    expect(() => run([bad])).toThrow(ZodError);
  });

  it("requires unavailable provenance to match a failed finding", () => {
    const bad = { ...obs({ segmentId: "dest", requirement: "step_free" }), provenance: "unavailable" } as Observation;
    expect(() => run([bad])).toThrow(ZodError);
  });
});

describe("avoid stairs", () => {
  it("uses step-free evidence for the same segment", () => {
    const j = journey();
    const a = assessJourney({ journey: j, requirements: [{ id: "r-stairs", kind: "avoid_stairs", level: "essential" }], observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(seg(a, "dest").condition).toBe("supported");
  });
  it("treats a stairs-only barrier as blocking", () => {
    const stairs = obs({ segmentId: "dest", requirement: "step_free", finding: "barrier", claim: "Three steps at entrance" });
    const a = assessJourney({ journey: journey(), requirements: [{ id: "r-stairs", kind: "avoid_stairs", level: "essential" }], observations: [...fullSupport().filter((o) => o.segmentId !== "dest"), stairs], sources: SOURCES, now: NOW });
    expect(a.condition).toBe("barrier");
  });
});

describe("provenance accounting", () => {
  it("counts the observations relied on by provenance", () => {
    const a = run(fullSupport().map((o) => ({ ...o, provenance: "synthetic" as const })));
    expect(a.provenance.synthetic).toBe(7);
    expect(a.provenance.live).toBe(0);
  });
});

describe("new requirement kinds stay unknown without evidence", () => {
  const kinds: Requirement[] = [
    { id: "elev", kind: "elevator_access", level: "essential" },
    { id: "surf", kind: "smooth_surface", level: "essential" },
    { id: "park", kind: "accessible_parking", level: "essential" },
    { id: "auto", kind: "automatic_door", level: "essential" },
    { id: "door", kind: "door_width", level: "essential", params: { minMillimeters: 815 } },
  ];
  it("never pass by default", () => {
    const j = journey({ segments: [...journey().segments, { id: "fac", kind: "destination_facilities", label: "Facilities", essential: true }, { id: "app", kind: "final_approach", label: "Path", essential: true }] });
    const a = assessJourney({ journey: j, requirements: kinds, observations: fullSupport(), sources: SOURCES, now: NOW });
    for (const s of a.segments) for (const r of s.requirements) expect(r.condition, `${s.segmentId}/${r.kind}`).not.toBe("supported");
    expect(a.condition).not.toBe("supported");
  });
  it("requires a minimum width for door_width", () => {
    expect(() => assessJourney({ journey: journey(), requirements: [{ id: "d", kind: "door_width", level: "essential" }], observations: [], sources: SOURCES, now: NOW })).toThrow(ZodError);
  });
  it("compares a documented door width with the requirement", () => {
    const door: Requirement = { id: "door", kind: "door_width", level: "essential", params: { minMillimeters: 815 } };
    const wide = obs({ segmentId: "dest", requirement: "door_width", claim: "Entrance door", measurement: { value: 910, unit: "mm" } });
    const narrow = obs({ segmentId: "dest", requirement: "door_width", claim: "Entrance door", measurement: { value: 760, unit: "mm" } });
    const bare = obs({ segmentId: "dest", requirement: "door_width", claim: "Entrance door is wide" });
    const at = (o: Observation) => assessJourney({ journey: journey(), requirements: [door], observations: [o], sources: SOURCES, now: NOW }).segments.find((s) => s.segmentId === "dest")!;
    expect(at(wide).condition).toBe("supported");
    expect(at(narrow).condition).toBe("barrier");
    expect(at(narrow).explanation).toMatch(/760 mm/);
    expect(at(bare).condition).toBe("unverified");
  });
  it("lets a documented elevator and a fresh status support elevator_access", () => {
    const e = obs({ segmentId: "entry", requirement: "elevator_access", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator in service" });
    const inv = obs({ segmentId: "entry", requirement: "elevator_access", sourceId: "gtfs", evidenceKind: "static_facility", claim: "Elevator from street to mezzanine" });
    const a = assessJourney({ journey: journey(), requirements: [{ id: "elev", kind: "elevator_access", level: "essential" }], observations: [e, inv], sources: SOURCES, now: NOW });
    expect(a.segments.find((s) => s.segmentId === "entry")?.condition).toBe("supported");
  });
});
