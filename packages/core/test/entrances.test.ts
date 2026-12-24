import { describe, expect, it } from "vitest";
import { assessEntrances, checkOpening, entranceSegmentId, type Entrance, type Observation, type Requirement, type Source } from "../src/index.js";
import { NOW, minutesAgo } from "./helpers.js";

const sources: Source[] = [
  { id: "map", name: "Venue map (test source)", url: "https://example.test/map", authority: "official" },
  { id: "hours", name: "Venue hours page (test source)", url: "https://example.test/hours", authority: "official" },
  { id: "osm", name: "OpenStreetMap (test source)", url: "https://example.test/osm", authority: "derived" },
];
const step: Requirement = { id: "step", kind: "step_free", level: "essential" };
const noHelp: Requirement = { id: "indep", kind: "independent_entry", level: "essential" };
const arrival = { day: 3, time: "11:00" };

const E = (id: string, kind: Entrance["kind"], patch: Partial<Entrance> = {}): Entrance => ({ id, venueId: "v", name: `${id} entrance`, kind, ...patch });
let n = 0;
const o = (entranceId: string, part: "approach" | "entrance", patch: Partial<Observation>): Observation => ({
  id: `t${++n}`, segmentId: entranceSegmentId(entranceId, part), requirement: "step_free", finding: "supported", basis: "positive_statement",
  evidenceKind: "venue_statement", claim: "Documented", sourceId: "map", provenance: "saved", retrievedAt: minutesAgo(30), scope: "entrance", ...patch,
});
const run = (entrances: Entrance[], observations: Observation[], requirements = [step], at = arrival) =>
  assessEntrances({ entrances, observations, sources, requirements, arrival: at, now: NOW });

describe("a building advertised as accessible", () => {
  it("does not make its main entrance accessible: building-level support is insufficient", () => {
    const building = o("main", "entrance", { scope: "building", claim: "The museum is wheelchair accessible" });
    const r = run([E("main", "main")], [building]);
    const e = r.ranked[0]!;
    expect(e.condition).toBe("unverified");
    expect(e.assessment.segments.find((s) => s.segmentId.endsWith("entrance"))?.requirements[0]?.reasonCode).toBe("BUILDING_LEVEL_ONLY");
    expect(r.status).toBe("candidate");
  });

  it("blocks a main entrance with documented stairs and names why", () => {
    const stairs = o("main", "entrance", { finding: "barrier", claim: "Central Park West entrance is not wheelchair accessible" });
    const r = run([E("main", "main")], [stairs]);
    expect(r.ranked[0]?.condition).toBe("barrier");
    expect(r.status).toBe("none");
    expect(r.primaryProblem?.explanation).toMatch(/not wheelchair accessible/);
  });
});

describe("alternative entrances", () => {
  const stairs = o("main", "entrance", { finding: "barrier", claim: "Main entrance has stairs" });
  const ramp = o("east", "entrance", { claim: "East entrance has a ramp" });

  it("finds a documented alternative but does not call it fully accessible while the path is unverified", () => {
    const r = run([E("main", "main"), E("east", "secondary")], [stairs, ramp]);
    expect(r.recommendedId).toBe("east");
    expect(r.status).toBe("candidate");
    const east = r.ranked[0]!;
    expect(east.condition).not.toBe("supported");
    expect(east.outstanding.join(" ")).toMatch(/not documented/);
    expect(r.primaryProblem?.entranceId).toBe("main");
    expect(r.summary).not.toMatch(/accessible/i);
  });

  it("is supported only when the approach and opening hours are also evidenced", () => {
    const path = o("east", "approach", { claim: "Step-free path from the stop to the east entrance" });
    const east = E("east", "secondary", { openingWindows: [{ days: [0, 1, 2, 3, 4, 5, 6], from: "09:00", to: "17:00" }], hoursCoverage: "complete", hoursSourceId: "hours", hoursRetrievedAt: minutesAgo(60) });
    const r = run([E("main", "main"), east], [stairs, ramp, path]);
    expect(r.status).toBe("supported");
    expect(r.recommendedId).toBe("east");
  });

  it("treats a documented closure at arrival as a barrier", () => {
    const path = o("east", "approach", { claim: "Step-free path" });
    const east = E("east", "secondary", { openingWindows: [{ days: [1, 2, 3, 4, 5], from: "09:00", to: "17:00" }], hoursCoverage: "complete", hoursSourceId: "hours", hoursRetrievedAt: minutesAgo(60) });
    const r = run([east], [ramp, path], [step], { day: 3, time: "18:30" });
    expect(r.ranked[0]?.condition).toBe("barrier");
    expect(r.ranked[0]?.opening.state).toBe("closed");
  });

  it("reports a temporary closure notice as a barrier and lets it be superseded by a newer one", () => {
    const path = o("east", "approach", { claim: "Step-free path" });
    const east = E("east", "secondary");
    const closure = o("east", "entrance", { requirement: "open_at_arrival", finding: "barrier", evidenceKind: "closure_notice", claim: "Entrance closed for repairs", sourceId: "hours", provenance: "synthetic", retrievedAt: minutesAgo(20), feature: "closure" });
    expect(run([east], [ramp, path, closure]).ranked[0]?.condition).toBe("barrier");
    const reopened = { ...closure, id: "t-reopen", finding: "supported" as const, claim: "Entrance reopened", retrievedAt: minutesAgo(5) };
    expect(run([east], [ramp, path, closure, reopened]).ranked[0]?.condition).not.toBe("barrier");
  });
});

describe("a closure notice against documented hours", () => {
  it("supersedes the hours and is a barrier, not a conflict", () => {
    const path = o("east", "approach", {});
    const ramp = o("east", "entrance", {});
    const hours = o("east", "entrance", { requirement: "open_at_arrival", evidenceKind: "opening_hours", sourceId: "hours", claim: "Open 9 to 5" });
    const closure = o("east", "entrance", { requirement: "open_at_arrival", finding: "barrier", evidenceKind: "closure_notice", sourceId: "hours", claim: "Closed today", retrievedAt: minutesAgo(5) });
    expect(run([E("east", "secondary")], [path, ramp, hours, closure]).ranked[0]?.condition).toBe("barrier");
  });
});

describe("opening hours", () => {
  const partial = E("rose", "secondary", { openingWindows: [{ days: [0, 1, 2, 3, 4, 5, 6], from: "00:00", to: "10:00" }, { days: [0, 1, 2, 3, 4, 5, 6], from: "17:00", to: "24:00" }], hoursCoverage: "partial", hoursSourceId: "hours" });
  it("a partial source never proves a closure", () => {
    expect(checkOpening(partial, { day: 2, time: "11:00" }).state).toBe("unknown");
    expect(checkOpening(partial, { day: 2, time: "09:30" }).state).toBe("open");
    expect(checkOpening(partial, { day: 2, time: "17:00" }).state).toBe("open");
  });
  it("no documented hours is unknown", () => {
    expect(checkOpening(E("x", "other"), arrival).state).toBe("unknown");
  });
  it("conflicting hours sources stay visible as a conflict", () => {
    const path = o("east", "approach", {});
    const a = o("east", "entrance", { requirement: "open_at_arrival", evidenceKind: "opening_hours", sourceId: "hours", claim: "Open until 17:00", feature: "opening_hours" });
    const b = o("east", "entrance", { requirement: "open_at_arrival", finding: "barrier", evidenceKind: "opening_hours", sourceId: "map", claim: "Closes at 15:00", feature: "opening_hours" });
    const ramp = o("east", "entrance", {});
    const r = run([E("east", "secondary")], [path, a, b, ramp]);
    expect(r.ranked[0]?.condition).toBe("conflicting");
  });
});

describe("entrance types the traveler excludes", () => {
  it("are listed and judged but never recommended", () => {
    const service = E("svc", "service");
    const side = E("side", "secondary");
    const obsList = [o("svc", "entrance", {}), o("svc", "approach", {}), o("side", "entrance", {})];
    const r = assessEntrances({ entrances: [service, side], observations: obsList, sources, requirements: [step], arrival, now: NOW, excludeKinds: ["service"] });
    expect(r.recommendedId).toBe("side");
    expect(r.ranked.find((x) => x.entranceId === "svc")?.excluded).toBe(true);
    expect(r.ranked[r.ranked.length - 1]?.entranceId).toBe("svc");
  });
  it("leave no recommendation when only an excluded entrance remains", () => {
    const r = assessEntrances({ entrances: [E("svc", "service")], observations: [o("svc", "entrance", {})], sources, requirements: [step], arrival, now: NOW, excludeKinds: ["service"] });
    expect(r.recommendedId).toBeNull();
    expect(r.status).toBe("none");
  });
});

describe("staff assistance", () => {
  it("an entrance that needs unavailable staff help fails an independent-entry requirement", () => {
    const ramp = o("north", "entrance", {});
    const intercom = o("north", "entrance", { requirement: "independent_entry", finding: "barrier", feature: "intercom", claim: "Entry requires calling staff on an intercom" });
    const r = run([E("north", "secondary")], [ramp, intercom], [step, noHelp]);
    expect(r.ranked[0]?.condition).toBe("barrier");
  });
  it("an undocumented assistance policy is unverified, not assumed", () => {
    const ramp = o("north", "entrance", {});
    const r = run([E("north", "secondary")], [ramp], [step, noHelp]);
    expect(r.ranked[0]?.assessment.segments.find((s) => s.segmentId.endsWith("entrance"))?.requirements.find((q) => q.kind === "independent_entry")?.reasonCode).toBe("NO_EVIDENCE");
  });
});

describe("missing information and ranking", () => {
  it("never ranks an undocumented entrance above one with a documented barrier-free record, and never calls it supported", () => {
    const ramp = o("a", "entrance", {});
    const r = run([E("b", "secondary"), E("a", "secondary")], [ramp]);
    expect(r.ranked.map((x) => x.entranceId)).toEqual(["a", "b"]);
    expect(r.ranked.every((x) => x.condition !== "supported")).toBe(true);
  });
  it("is deterministic", () => {
    const entrances = [E("b", "secondary"), E("a", "main")];
    const obs = [o("a", "entrance", { finding: "barrier" })];
    expect(run(entrances, obs)).toEqual(run([...entrances].reverse(), [...obs].reverse()));
  });
  it("never uses guarantee wording", () => {
    const r = run([E("a", "main"), E("b", "secondary")], [o("b", "entrance", {})]);
    const text = JSON.stringify(r);
    expect(text).not.toMatch(/guarantee|fully accessible|\bsafe\b/i);
  });
});
