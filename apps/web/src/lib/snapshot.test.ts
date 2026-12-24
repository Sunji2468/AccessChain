// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Observation } from "@accesschain/core";
import type { FixtureBundle, RawEntrancesBundle } from "../data/fixtureTypes";
import { emptyDraft, type Draft } from "../state/planner";
import { travelerSource } from "./assess";
import { computeView, type LiveState } from "./computeView";
import { loadEntrances } from "./entranceData";
import { readLiveEquipment } from "./live";
import { buildSnapshot, diffSnapshots, type Snapshot } from "./snapshot";

const dir = new URL("../../public/data/fixtures/2026-12-24/", import.meta.url);
const bundle = JSON.parse(readFileSync(new URL("bundle.json", dir), "utf8")) as FixtureBundle;
const entrances = loadEntrances(JSON.parse(readFileSync(new URL("entrances.json", dir), "utf8")) as RawEntrancesBundle);

function draft(o: string, d: string): Draft {
  const x = emptyDraft();
  x.originId = o;
  x.destinationId = d;
  x.departAt = "2026-12-25T10:30";
  x.requirements = x.requirements.map((r) => (r.kind === "step_free" ? { ...r, included: true } : r));
  return x;
}
function snap(dr: Draft, live: LiveState | null, takenAt: string): Snapshot {
  const res = computeView({ bundle, entrances, draft: dr, live, selfAttested: false, arrivalTime: "11:00", closureFor: null });
  if (res.status !== "ready") throw new Error("unsupported");
  const obs = new Map<string, Observation>();
  for (const o of res.view.entry.observations) obs.set(o.id, o);
  for (const o of live?.observations ?? []) obs.set(o.id, o);
  const sources = new Map([...bundle.sources, travelerSource()].map((s) => [s.id, s]));
  return buildSnapshot(res.view, obs, sources, takenAt, []);
}
const dr = draft("prospect-park-brooklyn", "brooklyn-botanic-garden");
const stamp = (ms: number) => new Date(new Date(bundle.capturedAt).getTime() + ms).toISOString();

describe("snapshots", () => {
  it("keep the evidence the assessment relied on, with sources and times", () => {
    const s = snap(dr, null, stamp(60_000));
    expect(s.mode).toBe("saved");
    expect(s.evidence.length).toBeGreaterThan(3);
    for (const e of s.evidence) {
      expect(e.sourceName).toBeTruthy();
      expect(Date.parse(e.retrievedAt)).toBeLessThanOrEqual(Date.parse(s.evidenceAsOf));
    }
    expect(s.evidenceAsOf).toBe(bundle.capturedAt);
  });

  it("report no change when nothing changed", () => {
    const a = snap(dr, null, stamp(60_000));
    const b = snap(dr, null, stamp(120_000));
    const d = diffSnapshots(a, b);
    expect(d.unchanged).toBe(true);
    expect(d.segments).toEqual([]);
  });

  it("name the segment, the old and new condition and the evidence that changed when an elevator goes out", async () => {
    const before = snap(dr, null, stamp(60_000));
    const feed = [{ equipment: "EL382", outagedate: "12/24/2026 06:00:00 PM", estimatedreturntoservice: "12/25/2026 06:00:00 AM", reason: "Repair", isupcomingoutage: "N" }];
    const at = new Date(stamp(10 * 60_000));
    const live = await readLiveEquipment([bundleEntry()], (async () => new Response(JSON.stringify(feed), { status: 200 })) as unknown as typeof fetch, () => at);
    const after = snap(dr, { observations: live.observations, at: at.toISOString() }, at.toISOString());
    const d = diffSnapshots(before, after);
    expect(d.journeyChanged).toBe(true);
    expect(d.to).toBe("barrier");
    const entry = d.segments.find((s) => s.segmentId === "entry")!;
    expect(entry.conditionChanged).toBe(true);
    expect(entry.from).not.toBe("barrier");
    expect(entry.to).toBe("barrier");
    expect(entry.changed.some((c) => c.before.finding === "unknown" && c.after.finding === "barrier")).toBe(true);
    expect(entry.changed[0]?.after.provenance).toBe("live");
    expect(d.checkedAt).toBe(at.toISOString());
  });

  it("shows a failed recheck as evidence that became unavailable, not as a silent pass", async () => {
    const before = snap(dr, null, stamp(60_000));
    const at = new Date(stamp(10 * 60_000));
    const live = await readLiveEquipment([bundleEntry()], (async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch, () => at);
    const after = snap(dr, { observations: live.observations, at: at.toISOString() }, at.toISOString());
    const d = diffSnapshots(before, after);
    expect(d.unchanged).toBe(false);
    expect(d.segments.flatMap((s) => s.added).some((e) => e.finding === "source_unavailable")).toBe(true);
    expect(d.to).not.toBe("supported");
  });
});

function bundleEntry() {
  return bundle.journeys.find((j) => j.id === "pp-brooklyn-botanic")!;
}
