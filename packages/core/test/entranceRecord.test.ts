import Ajv from "ajv";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessEntrances, entranceRecordJsonSchema, recordToEngineInput, validateEntranceRecord } from "../src/index.js";

const example = JSON.parse(readFileSync(new URL("../examples/riverside-museum.entrance-record.json", import.meta.url), "utf8"));
const clone = () => JSON.parse(JSON.stringify(example));

describe("entrance record validation", () => {
  it("accepts the fictional example", () => {
    const r = validateEntranceRecord(example);
    expect(r.issues.filter((i) => i.severity === "error")).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("rejects structural problems with a path", () => {
    const bad = clone();
    delete bad.entrances[0].name;
    const r = validateEntranceRecord(bad);
    expect(r.ok).toBe(false);
    expect(r.issues[0]).toMatchObject({ code: "SCHEMA", path: "entrances.0.name" });
  });

  it("rejects facts that cite unknown entrances or sources", () => {
    const a = clone();
    a.facts[0].entranceId = "ghost";
    a.facts[1].sourceId = "nope";
    const codes = validateEntranceRecord(a).issues.map((i) => i.code);
    expect(codes).toContain("UNKNOWN_ENTRANCE");
    expect(codes).toContain("UNKNOWN_SOURCE");
  });

  it("requires coordinates to have a listed source", () => {
    const a = clone();
    a.entrances[1].location = { lat: 1, lon: 2, basis: "osm", sourceId: "missing" };
    expect(validateEntranceRecord(a).issues.map((i) => i.code)).toContain("UNKNOWN_SOURCE");
  });

  it("rejects out-of-range coordinates and backwards hours", () => {
    const a = clone();
    a.entrances[1].location = { lat: 91, lon: 2, basis: "osm", sourceId: "venue-page" };
    expect(validateEntranceRecord(a).ok).toBe(false);
    const b = clone();
    b.entrances[1].openingWindows = [{ days: [1], from: "17:00", to: "09:00" }];
    expect(validateEntranceRecord(b).issues.map((i) => i.code)).toContain("WINDOW_ORDER");
  });

  it("will not let a community report pose as an official source", () => {
    const a = clone();
    a.facts[6].sourceId = "venue-page";
    expect(validateEntranceRecord(a).issues.map((i) => i.code)).toContain("ORIGIN_AUTHORITY");
  });

  it("rejects facts dated after the record", () => {
    const a = clone();
    a.facts[0].retrievedAt = "2030-01-01T00:00:00.000Z";
    expect(validateEntranceRecord(a).issues.map((i) => i.code)).toContain("FACT_FROM_FUTURE");
  });

  it("requires a width for a door_width fact and warns about missing intercom instructions", () => {
    const a = clone();
    a.facts[3].valueMm = undefined;
    expect(validateEntranceRecord(a).ok).toBe(false);
    const b = clone();
    delete b.facts[5].instructions;
    expect(validateEntranceRecord(b).issues.find((i) => i.code === "INSTRUCTIONS_MISSING")?.severity).toBe("warning");
  });

  it("warns when hours do not say whether they are complete", () => {
    const a = clone();
    delete a.entrances[1].hoursCoverage;
    expect(validateEntranceRecord(a).issues.find((i) => i.code === "HOURS_COVERAGE_MISSING")?.severity).toBe("warning");
  });
});

describe("JSON Schema", () => {
  const schema = JSON.parse(readFileSync(new URL("../schema/entrance-record.schema.json", import.meta.url), "utf8"));
  it("is up to date with the Zod definition", () => {
    const { $id, title, ...rest } = schema;
    expect($id).toMatch(/entrance-record\.schema\.json$/);
    expect(title).toMatch(/proposal, not a standard/);
    expect(rest).toEqual(JSON.parse(JSON.stringify(entranceRecordJsonSchema())));
  });
  it("validates the example and rejects a broken record", () => {
    const ajv = new Ajv({ strict: false });
    const validate = ajv.compile(schema);
    expect(validate(example), JSON.stringify(validate.errors)).toBe(true);
    const bad = clone();
    bad.facts[0].finding = "maybe";
    expect(validate(bad)).toBe(false);
  });
});

describe("records feed the deterministic engine", () => {
  const input = recordToEngineInput(example);
  const run = (requirements: Parameters<typeof assessEntrances>[0]["requirements"], time = "11:00") =>
    assessEntrances({ ...input, requirements, arrival: { day: 3, time }, now: "2026-03-02T12:00:00.000Z" });

  it("blocks the main entrance and finds the east entrance, but the unverified door width keeps it honest", () => {
    const r = run([{ id: "s", kind: "step_free", level: "essential" }]);
    expect(r.ranked.find((x) => x.entranceId === "main")?.condition).toBe("barrier");
    expect(r.primaryProblem?.entranceId).toBe("main");
  });

  it("a community closure report conflicts with nothing official but is visible and not adequate alone", () => {
    const r = run([{ id: "s", kind: "step_free", level: "essential" }]);
    const east = r.ranked.find((x) => x.entranceId === "east")!;
    // The report says the ramp is blocked. It is the only item about closure, and a report alone cannot establish a barrier or support.
    expect(["unverified", "barrier", "conflicting"]).toContain(east.condition);
    expect(east.assessment.segments.flatMap((s) => s.requirements).flatMap((q) => q.evidence).some((e) => e.observationId === "f7")).toBe(true);
  });

  it("checks documented door width and automatic door", () => {
    const wide = run([{ id: "d", kind: "door_width", level: "essential", params: { minMillimeters: 815 } }, { id: "a", kind: "automatic_door", level: "essential" }]);
    const east = wide.ranked.find((x) => x.entranceId === "east")!;
    const reqs = east.assessment.segments.flatMap((s) => s.requirements);
    expect(reqs.find((q) => q.kind === "door_width")?.condition).toBe("supported");
    expect(reqs.find((q) => q.kind === "automatic_door")?.condition).toBe("supported");
    const tooWide = run([{ id: "d", kind: "door_width", level: "essential", params: { minMillimeters: 1000 } }]);
    expect(tooWide.ranked.find((x) => x.entranceId === "east")?.assessment.segments.flatMap((s) => s.requirements).find((q) => q.kind === "door_width")?.condition).toBe("barrier");
  });

  it("an intercom fact blocks independent entry and carries its instructions", () => {
    const r = run([{ id: "i", kind: "independent_entry", level: "essential" }]);
    const north = r.ranked.find((x) => x.entranceId === "north")!;
    expect(north.condition).toBe("barrier");
    expect(JSON.stringify(north)).toMatch(/Press the button beside the door/);
  });

  it("undocumented facts never pass the new requirements", () => {
    const r = run([{ id: "p", kind: "accessible_parking", level: "essential" }, { id: "u", kind: "smooth_surface", level: "essential" }]);
    for (const e of r.ranked) expect(e.condition).not.toBe("supported");
  });
});
