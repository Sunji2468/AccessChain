// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assessJourney, compareCandidates, JourneySchema, ObservationSchema, SourceSchema, type Requirement } from "@accesschain/core";

const bundle = JSON.parse(readFileSync(new URL("../../public/data/fixtures/2026-12-24/bundle.json", import.meta.url), "utf8"));
const step: Requirement = { id: "r1", kind: "step_free", level: "essential" };
const veh: Requirement = { id: "r2", kind: "wheelchair_vehicle", level: "essential" };
const at = bundle.capturedAt as string;

describe("saved MTA fixtures", () => {
  it("validate against the core schemas", () => {
    for (const s of bundle.sources) SourceSchema.parse(s);
    for (const j of bundle.journeys) {
      JourneySchema.parse(j.journey);
      for (const o of j.observations) ObservationSchema.parse(o);
      const ids = new Set(j.journey.segments.map((s: { id: string }) => s.id));
      for (const o of j.observations) expect(ids.has(o.segmentId), `${o.id} -> ${o.segmentId}`).toBe(true);
    }
  });

  it("prints the engine's reading of each journey", () => {
    for (const j of bundle.journeys) {
      const a = assessJourney({ journey: j.journey, requirements: [step, veh], observations: j.observations, sources: bundle.sources, now: at });
      console.log(`\n${j.id}: ${a.condition} / ${a.reasonCode}`);
      for (const s of a.segments) console.log(`   ${s.direction === "return" ? "R " : "  "}${s.segmentId.padEnd(12)} ${s.condition.padEnd(11)} ${s.reasonCode}`);
    }
    expect(true).toBe(true);
  });
});
