// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FixtureBundle, RawEntrancesBundle } from "../data/fixtureTypes";
import { loadEntrances } from "./entranceData";
import { emptyDraft, type Draft } from "../state/planner";
import { evaluateEntry, findEntry, requirementsFromDraft, travelerSource } from "./assess";
import { composeWithEntrance, entranceChoice, syntheticClosure } from "./entrances";

const dir = new URL("../../public/data/fixtures/2026-12-24/", import.meta.url);
const bundle = JSON.parse(readFileSync(new URL("bundle.json", dir), "utf8")) as FixtureBundle;
const entrances = loadEntrances(JSON.parse(readFileSync(new URL("entrances.json", dir), "utf8")) as RawEntrancesBundle);
const now = bundle.capturedAt;

function draft(o: string, d: string, patch: Partial<Draft> = {}): Draft {
  const x = emptyDraft();
  x.originId = o;
  x.destinationId = d;
  x.departAt = "2026-12-25T10:30";
  x.requirements = x.requirements.map((r) => (r.kind === "step_free" ? { ...r, included: true } : r));
  return { ...x, ...patch };
}
const choiceFor = (venueId: string, dr: Draft, time: string, extra = [] as ReturnType<typeof syntheticClosure>[]) =>
  entranceChoice(entrances.venues[venueId]!, [...bundle.sources, travelerSource()], requirementsFromDraft(dr), { day: 5, time }, now, extra);

describe("AMNH: a building advertised as accessible whose main entrance is not", () => {
  const dr = draft("inwood-manhattan", "amnh");
  it("blocks the Central Park West entrance and the subway entrance from the museum's own map", () => {
    const c = choiceFor("amnh", dr, "11:00");
    const byId = Object.fromEntries(c.ranked.map((r) => [r.entranceId, r]));
    expect(byId["cpw"]?.condition).toBe("barrier");
    expect(byId["subway"]?.condition).toBe("barrier");
    expect(c.primaryProblem?.entranceId).toBe("cpw");
    expect(c.primaryProblem?.explanation).toMatch(/Central Park West/);
  });

  it("finds the 81st Street / Rose Center entrance but does not call it fully accessible", () => {
    const c = choiceFor("amnh", dr, "11:00");
    expect(c.recommendedId).toBe("rose");
    expect(c.status).toBe("candidate");
    const rose = c.ranked[0]!;
    expect(rose.condition).toBe("unverified");
    // Step-free is supported by the map's exclusion, but the path and the hours at 11:00 are not documented.
    expect(rose.outstanding.join(" ")).toMatch(/path to this entrance is not documented/);
    expect(rose.outstanding.join(" ")).toMatch(/not among them|not documented/);
    expect(c.summary).not.toMatch(/accessible/i);
  });

  it("knows the entrance is documented as available after 5 pm, yet the path stays unverified", () => {
    const c = choiceFor("amnh", dr, "18:00");
    const rose = c.ranked[0]!;
    expect(rose.opening.state).toBe("open");
    expect(rose.condition).toBe("unverified");
    expect(c.status).toBe("candidate");
  });

  it("a closure of the alternative leaves no usable entrance", () => {
    const venue = entrances.venues["amnh"]!;
    const closure = syntheticClosure(venue, "rose", now);
    const c = choiceFor("amnh", dr, "18:00", [closure]);
    expect(c.status).toBe("none");
    expect(c.ranked.every((r) => r.condition === "barrier")).toBe(true);
    expect(closure.provenance).toBe("synthetic");
  });

  it("the whole journey follows the entrance result, not the building designation", () => {
    const entry = findEntry(bundle, "inwood-manhattan", "amnh")!;
    const venue = entrances.venues["amnh"]!;
    const arrival = { day: 5, time: "11:00" };
    const c = choiceFor("amnh", dr, "11:00");
    const composed = composeWithEntrance(entry, venue, c, arrival, now, []);
    const a = evaluateEntry(bundle, composed, dr, { now, extraObservations: [], selfAttested: false }, true);
    const dest = a.segments.find((s) => s.segmentId === "dest")!;
    expect(dest.label).toMatch(/Rose Center/);
    expect(dest.condition).toBe("unverified");
    expect(a.segments.find((s) => s.segmentId === "walk")?.condition).toBe("unverified");
  });
});

describe("Queens Museum: building-level statement only", () => {
  it("is unverified because the museum names no entrance", () => {
    const c = choiceFor("queens-museum", draft("jackson-heights-queens", "queens-museum"), "11:00");
    expect(c.ranked[0]?.condition).toBe("unverified");
    const reason = c.ranked[0]!.assessment.segments.find((s) => s.segmentId.endsWith(".entrance"))!.requirements[0]!.reasonCode;
    expect(reason).toBe("BUILDING_LEVEL_ONLY");
  });
});

describe("Brooklyn Botanic Garden: entrance-level statements and a second source", () => {
  it("lists named entrances and keeps the after-hours building as undocumented", () => {
    const c = choiceFor("brooklyn-botanic-garden", draft("prospect-park-brooklyn", "brooklyn-botanic-garden"), "11:00");
    const byId = Object.fromEntries(c.ranked.map((r) => [r.entranceId, r]));
    expect(byId["washington"]?.condition).toBe("unverified");
    expect(byId["admin"]?.condition).toBe("unverified");
    const wash = byId["washington"]!.assessment.segments.find((s) => s.segmentId.endsWith(".entrance"))!.requirements.find((r) => r.kind === "step_free")!;
    expect(wash.condition).toBe("supported");
    expect(wash.evidence.length).toBeGreaterThanOrEqual(2);
  });
  it("only places entrances that a source locates", () => {
    const v = entrances.venues["brooklyn-botanic-garden"]!;
    expect(v.entrances.filter((e) => e.location).map((e) => e.id)).toEqual(["washington"]);
    for (const e of v.entrances) if (e.location) expect(["osm", "official", "survey"]).toContain(e.location.basis);
  });
});

describe("entrance data hygiene", () => {
  it("every entrance observation cites a listed source and a documented entrance", () => {
    const ids = new Set(bundle.sources.map((s) => s.id));
    for (const v of Object.values(entrances.venues)) {
      const eids = new Set(v.entrances.map((e) => `ent.${e.id}.`));
      for (const o of v.observations) {
        expect(ids.has(o.sourceId), `${o.id} source ${o.sourceId}`).toBe(true);
        expect([...eids].some((p) => o.segmentId.startsWith(p)), o.id).toBe(true);
        expect(Date.parse(o.retrievedAt)).toBeLessThanOrEqual(Date.parse(entrances.capturedAt));
      }
    }
  });
});

describe("published entrance records", () => {
  it("validate with the public validator and match what the app loads", async () => {
    const { validateEntranceRecord } = await import("@accesschain/core");
    for (const venue of Object.keys(entrances.venues)) {
      const published = JSON.parse(readFileSync(new URL(`../../public/data/entrances/${venue}.entrance-record.json`, import.meta.url), "utf8"));
      const result = validateEntranceRecord(published);
      expect(result.issues.filter((i) => i.severity === "error"), venue).toEqual([]);
      expect(published).toEqual(JSON.parse(JSON.stringify(entrances.venues[venue]!.record)));
    }
  });
  it("every published record says fixtures are saved snapshots, never live", () => {
    for (const v of Object.values(entrances.venues)) for (const f of v.record.facts) expect(f.provenance).toBe("saved");
  });
});
