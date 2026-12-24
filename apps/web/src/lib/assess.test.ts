// @vitest-environment node
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { FixtureBundle } from "../data/fixtureTypes";
import { emptyDraft, type Draft } from "../state/planner";
import { alternativesOf, compareEntries, evaluateEntry, findEntry } from "./assess";
import { readLiveEquipment } from "./live";

const bundle = JSON.parse(readFileSync(new URL("../../public/data/fixtures/2026-12-24/bundle.json", import.meta.url), "utf8")) as FixtureBundle;

function draftFor(originId: string, destinationId: string, patch: Partial<Draft> = {}): Draft {
  const d = emptyDraft();
  d.originId = originId;
  d.destinationId = destinationId;
  d.requirements = d.requirements.map((r) => (r.kind === "step_free" ? { ...r, included: true } : r));
  return { ...d, ...patch };
}
const at = (patch = {}) => ({ now: bundle.capturedAt, extraObservations: [], selfAttested: false, ...patch });

describe("assessment from saved MTA fixtures", () => {
  it("finds the Mets-Willets Point barrier for Queens Museum from the MTA station flag", () => {
    const entry = findEntry(bundle, "jackson-heights-queens", "queens-museum")!;
    const a = evaluateEntry(bundle, entry, draftFor("jackson-heights-queens", "queens-museum"), at());
    expect(a.condition).toBe("barrier");
    const exit = a.segments.find((s) => s.segmentId === "exit")!;
    expect(exit.condition).toBe("barrier");
    expect(exit.requirements[0]?.explanation).toMatch(/Mets-Willets Point/);
    expect(exit.requirements[0]?.explanation).toMatch(/not ADA accessible/);
  });

  it("finds the real Inwood-207 St elevator outage at the entrance", () => {
    const entry = findEntry(bundle, "inwood-manhattan", "amnh")!;
    const a = evaluateEntry(bundle, entry, draftFor("inwood-manhattan", "amnh"), at());
    const seg = a.segments.find((s) => s.segmentId === "entry")!;
    expect(seg.condition).toBe("barrier");
    expect(seg.explanation).toMatch(/EL148/);
  });

  it("records the unavailable venue page as an unavailable source, not as support", () => {
    const entry = findEntry(bundle, "inwood-manhattan", "amnh")!;
    const a = evaluateEntry(bundle, entry, draftFor("inwood-manhattan", "amnh"), at());
    expect(a.segments.find((s) => s.segmentId === "dest")?.condition).toBe("unavailable");
  });

  it("never calls any saved journey supported while GTFS gives no wheelchair data", () => {
    for (const e of bundle.journeys) {
      const a = evaluateEntry(bundle, e, draftFor(e.originId, e.destinationId), at());
      expect(a.condition, e.id).not.toBe("supported");
    }
  });

  it("drops return segments unless a return time is set", () => {
    const entry = findEntry(bundle, "jackson-heights-queens", "queens-museum")!;
    const without = evaluateEntry(bundle, entry, draftFor("jackson-heights-queens", "queens-museum"), at());
    const withReturn = evaluateEntry(bundle, entry, draftFor("jackson-heights-queens", "queens-museum", { returnAt: "2026-12-25T15:00" }), at());
    expect(without.segments.some((s) => s.direction === "return")).toBe(false);
    expect(withReturn.segments.some((s) => s.direction === "return")).toBe(true);
  });

  it("lets the traveler's own confirmation support the departure only", () => {
    const entry = findEntry(bundle, "prospect-park-brooklyn", "brooklyn-botanic-garden")!;
    const before = evaluateEntry(bundle, entry, draftFor("prospect-park-brooklyn", "brooklyn-botanic-garden"), at());
    const after = evaluateEntry(bundle, entry, draftFor("prospect-park-brooklyn", "brooklyn-botanic-garden"), at({ selfAttested: true }));
    expect(before.segments.find((s) => s.segmentId === "dep")?.condition).toBe("unverified");
    expect(after.segments.find((s) => s.segmentId === "dep")?.condition).toBe("supported");
    expect(after.segments.find((s) => s.segmentId === "entry")?.condition).toBe(before.segments.find((s) => s.segmentId === "entry")?.condition);
  });

  it("re-evaluates the alternative from its own evidence and does not clear the barrier it shares", () => {
    const entry = findEntry(bundle, "inwood-manhattan", "amnh")!;
    const alts = alternativesOf(bundle, entry.id);
    expect(alts).toHaveLength(1);
    const results = compareEntries(bundle, [entry, ...alts], entry.id, draftFor("inwood-manhattan", "amnh"), at());
    const alt = results.find((r) => r.journeyId === "inwood-amnh-via-181")!;
    expect(alt.assessment.condition).toBe("barrier");
    expect(alt.assessment.segments.find((s) => s.segmentId === "exit")?.condition).toBe("barrier");
    expect(alt.assessment.segments.find((s) => s.segmentId === "entry")?.condition).not.toBe("barrier");
  });

  it("shows unverified onward travel for the Flushing-Main St alternative", () => {
    const entry = findEntry(bundle, "jackson-heights-queens", "queens-museum")!;
    const results = compareEntries(bundle, [entry, ...alternativesOf(bundle, entry.id)], entry.id, draftFor("jackson-heights-queens", "queens-museum"), at());
    const alt = results.find((r) => r.journeyId === "jh-queens-museum-via-flushing")!;
    expect(alt.assessment.segments.find((s) => s.segmentId === "exit")?.condition).not.toBe("barrier");
    expect(alt.assessment.segments.find((s) => s.segmentId === "walk")?.condition).toBe("unverified");
    expect(alt.assessment.condition).not.toBe("supported");
  });

  it("goes outdated after the saved equipment evidence passes its freshness limit", () => {
    const entry = findEntry(bundle, "prospect-park-brooklyn", "brooklyn-botanic-garden")!;
    const later = new Date(new Date(bundle.capturedAt).getTime() + 3 * 3600_000).toISOString();
    const a = evaluateEntry(bundle, entry, draftFor("prospect-park-brooklyn", "brooklyn-botanic-garden"), at({ now: later }));
    expect(a.segments.find((s) => s.segmentId === "entry")?.reasonCode).toMatch(/STALE|OUTDATED|REQUIRED_EVIDENCE/);
  });
});

describe("live equipment adapter", () => {
  const entry = findEntry(bundle, "inwood-manhattan", "amnh")!;
  const when = () => new Date("2026-12-24T19:00:00.000Z");

  it("turns a listed current outage on a non-redundant elevator into a barrier observation", async () => {
    const feed = [{ equipment: "EL148", outagedate: "12/24/2026 05:24:00 AM", estimatedreturntoservice: "12/28/2026 02:00:00 PM", reason: "Repair", isupcomingoutage: "N" }];
    const fetchStub = (async () => new Response(JSON.stringify(feed), { status: 200 })) as unknown as typeof fetch;
    const r = await readLiveEquipment([entry], fetchStub, when);
    expect(r.ok).toBe(true);
    const entryObs = r.observations.find((o) => o.segmentId === "entry")!;
    expect(entryObs.finding).toBe("barrier");
    expect(entryObs.provenance).toBe("live");
  });

  it("does not report a working elevator when nothing is listed", async () => {
    const fetchStub = (async () => new Response("[]", { status: 200 })) as unknown as typeof fetch;
    const r = await readLiveEquipment([entry], fetchStub, when);
    const o = r.observations.find((x) => x.segmentId === "entry")!;
    expect(o.finding).toBe("unknown");
    expect(o.basis).toBe("absence_of_report");
    expect(o.claim).toMatch(/not confirmation/);
  });

  it("records a failed read as unavailable and invents nothing", async () => {
    const soon = new Date(new Date(bundle.capturedAt).getTime() + 5 * 60_000);
    const fetchStub = (async () => { throw new TypeError("Failed to fetch"); }) as unknown as typeof fetch;
    const r = await readLiveEquipment([entry], fetchStub, () => soon);
    expect(r.ok).toBe(false);
    expect(r.events[0]?.status).toBe("error");
    expect(r.observations.every((o) => o.finding === "source_unavailable" && o.provenance === "unavailable")).toBe(true);
    const draft = draftFor("inwood-manhattan", "amnh");
    // Within the saved outage's freshness window, a failed read must not hide it.
    const fresh = evaluateEntry(bundle, entry, draft, { now: soon.toISOString(), extraObservations: r.observations, selfAttested: false });
    expect(fresh.segments.find((s) => s.segmentId === "entry")?.condition).toBe("barrier");
    // Later, the saved outage is out of date and says so, rather than silently counting as current.
    const later = new Date(soon.getTime() + 2 * 3600_000).toISOString();
    const stale = evaluateEntry(bundle, entry, draft, { now: later, extraObservations: [], selfAttested: false });
    expect(stale.segments.find((s) => s.segmentId === "entry")?.condition).toBe("outdated");
  });
});
