import { describe, expect, it } from "vitest";
import { assessJourney, compareCandidates, diffAssessments, CONDITION_LABEL, JOURNEY_LABEL, REASONS, DISCLAIMER, SEVERITY, type Observation, type Requirement } from "../src/index.js";
import { NOW, SOURCES, STEP_FREE, WHEELCHAIR_VEHICLE, fullSupport, journey, minutesAgo, daysAgo, obs } from "./helpers.js";

const reqs: Requirement[] = [STEP_FREE, WHEELCHAIR_VEHICLE];

// A small seeded generator keeps these randomized checks reproducible.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function randomObservations(next: () => number): Observation[] {
  const segs = ["dep", "entry", "board", "ride", "dest"];
  const kinds = ["step_free", "wheelchair_vehicle"] as const;
  const evidenceKinds = ["static_facility", "equipment_status", "schedule_attribute", "venue_statement", "user_report"] as const;
  const out: Observation[] = [];
  const n = Math.floor(next() * 14);
  for (let i = 0; i < n; i += 1) {
    const roll = next();
    const failed = roll < 0.1;
    out.push({
      id: `r${i}`,
      segmentId: segs[Math.floor(next() * segs.length)]!,
      requirement: kinds[Math.floor(next() * kinds.length)]!,
      finding: failed ? "source_unavailable" : roll < 0.3 ? "barrier" : roll < 0.4 ? "unknown" : "supported",
      basis: failed ? "failure" : roll < 0.4 && roll >= 0.3 ? "absence_of_report" : "positive_statement",
      evidenceKind: evidenceKinds[Math.floor(next() * evidenceKinds.length)]!,
      claim: "generated",
      sourceId: SOURCES[Math.floor(next() * SOURCES.length)]!.id,
      provenance: failed ? "unavailable" : "synthetic",
      retrievedAt: minutesAgo(Math.floor(next() * 60 * 24 * 600)),
    });
  }
  return out;
}

describe("invariants over randomized evidence", () => {
  it("never reports supported unless every essential requirement is supported", () => {
    for (let seed = 1; seed <= 400; seed += 1) {
      const next = rng(seed);
      const a = assessJourney({ journey: journey(), requirements: reqs, observations: randomObservations(next), sources: SOURCES, now: NOW });
      if (a.condition === "supported") {
        for (const s of a.segments) {
          expect(s.condition).toBe("supported");
          for (const r of s.requirements) {
            expect(r.condition).toBe("supported");
            expect(r.evidence.length).toBeGreaterThan(0);
          }
        }
      }
      // The journey condition is exactly the worst essential segment unless coverage downgrades it.
      const worst = Math.max(...a.segments.filter((s) => s.essential).map((s) => SEVERITY[s.condition]));
      expect(SEVERITY[a.condition]).toBeGreaterThanOrEqual(worst);
    }
  });

  it("is deterministic and independent of observation order", () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      const observations = randomObservations(rng(seed));
      const first = assessJourney({ journey: journey(), requirements: reqs, observations, sources: SOURCES, now: NOW });
      const again = assessJourney({ journey: journey(), requirements: reqs, observations, sources: SOURCES, now: NOW });
      const shuffled = assessJourney({ journey: journey(), requirements: reqs, observations: [...observations].reverse(), sources: SOURCES, now: NOW });
      expect(again).toEqual(first);
      expect(shuffled).toEqual(first);
    }
  });

  it("never lets a fresh confirmed barrier on a required requirement end in a non-barrier, non-conflict journey", () => {
    for (let seed = 1; seed <= 200; seed += 1) {
      const next = rng(seed + 1000);
      const injected = obs({ segmentId: "board", requirement: "wheelchair_vehicle", finding: "barrier", claim: "No ramp" });
      const a = assessJourney({ journey: journey(), requirements: reqs, observations: [...randomObservations(next), injected], sources: SOURCES, now: NOW });
      expect(["barrier", "conflicting"]).toContain(a.condition);
    }
  });
});

describe("wording (R3.10, R3.12)", () => {
  const forbidden = /guarantee|\bsafe(ly)?\b|fully accessible|100\s?%|\d+\s?%/i;

  it("never uses guarantee language or percentages in any status text", () => {
    const strings: string[] = [DISCLAIMER, ...Object.values(CONDITION_LABEL), ...Object.values(JOURNEY_LABEL), ...Object.keys(REASONS)];
    for (let seed = 1; seed <= 300; seed += 1) {
      const a = assessJourney({ journey: journey({ returnRequested: seed % 3 === 0 }), requirements: [...reqs, { id: "walk", kind: "max_walk", level: "preference", params: { maxMeters: 300 } }], observations: randomObservations(rng(seed)), sources: SOURCES, now: NOW });
      strings.push(a.explanation, a.disclaimer);
      for (const s of a.segments) {
        strings.push(s.explanation);
        for (const r of s.requirements) strings.push(r.explanation);
      }
      for (const r of a.requirements) strings.push(r.explanation);
      for (const p of a.preferences) strings.push(p.explanation);
      for (const r of a.recheck) strings.push(r.action);
    }
    for (const text of strings) expect(text, text).not.toMatch(forbidden);
  });

  it("always carries the changing-conditions statement", () => {
    const a = assessJourney({ journey: journey(), requirements: reqs, observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(a.disclaimer).toMatch(/conditions can change/i);
    expect(a.explanation).toMatch(/conditions can change/i);
  });

  it("exposes no numeric accessibility score", () => {
    const a = assessJourney({ journey: journey(), requirements: reqs, observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(Object.keys(a).filter((k) => /score|percent|rating/i.test(k))).toEqual([]);
  });
});

describe("assessment diff (R3.16)", () => {
  it("names the segment that changed and the reason", () => {
    const before = assessJourney({ journey: journey(), requirements: reqs, observations: fullSupport(), sources: SOURCES, now: NOW });
    const outage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service", retrievedAt: minutesAgo(1) });
    const nowLater = new Date(new Date(NOW).getTime() + 2 * 60_000).toISOString();
    const after = assessJourney({ journey: journey(), requirements: reqs, observations: [...fullSupport(), outage], sources: SOURCES, now: nowLater });
    const diff = diffAssessments(before, after);
    expect(diff.journeyChanged).toBe(true);
    expect(diff.from).toBe("supported");
    expect(diff.to).toBe("barrier");
    expect(diff.changes).toHaveLength(1);
    expect(diff.changes[0]).toMatchObject({ segmentId: "entry", from: "supported", to: "barrier", reasonCode: "BARRIER_CONFIRMED" });
    expect(diff.changes[0]?.evidenceAdded).toContain(outage.id);
  });

  it("reports nothing when nothing changed", () => {
    const a = assessJourney({ journey: journey(), requirements: reqs, observations: fullSupport(), sources: SOURCES, now: NOW });
    expect(diffAssessments(a, a)).toMatchObject({ journeyChanged: false, changes: [] });
  });
});

describe("alternatives (R3.15)", () => {
  const original = journey({ id: "orig", label: "Direct route", transfers: 0, duration: { minutes: 30, basis: "provider" } });
  const outage = obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", sourceId: "equip", evidenceKind: "equipment_status", claim: "Elevator out of service" });
  const origEv = [...fullSupport().filter((o) => !(o.segmentId === "entry" && o.evidenceKind === "equipment_status")), outage];

  function altJourney(id: string, minutes: number, transfers: number) {
    return journey({
      id,
      label: `Alternative ${id}`,
      transfers,
      duration: { minutes, basis: "provider" },
      segments: journey().segments.map((s) => ({ ...s, id: `${id}-${s.id}` })),
    });
  }
  function altEvidence(id: string, skip: string[] = []): Observation[] {
    return fullSupport().filter((o) => !skip.includes(o.segmentId)).map((o) => ({ ...o, id: `${id}-${o.id}`, segmentId: `${id}-${o.segmentId}` }));
  }

  it("re-evaluates every segment and does not inherit support from removing one barrier", () => {
    const results = compareCandidates({
      candidates: [
        { journey: original, observations: origEv },
        { journey: altJourney("altA", 42, 1), observations: altEvidence("altA") },
        // Alternative B avoids the outage but has no destination evidence at all.
        { journey: altJourney("altB", 36, 1), observations: altEvidence("altB", ["dest"]) },
      ],
      requirements: reqs,
      sources: SOURCES,
      now: NOW,
    });
    const byId = Object.fromEntries(results.map((r) => [r.journeyId, r]));
    expect(byId["orig"]?.assessment.condition).toBe("barrier");
    expect(byId["altA"]?.assessment.condition).toBe("supported");
    expect(byId["altB"]?.assessment.condition).toBe("unverified");
    expect(results[0]?.journeyId).toBe("altA");
    expect(results.map((r) => r.rank)).toEqual([1, 2, 3]);
  });

  it("explains the tradeoff using only sourced figures", () => {
    const [first] = compareCandidates({
      candidates: [
        { journey: original, observations: [...origEv.filter((o) => o !== outage), obs({ segmentId: "entry", requirement: "step_free", finding: "barrier", claim: "Elevator out of service", sourceId: "equip", evidenceKind: "equipment_status", id: "x-hard" })].filter((o) => !(o.segmentId === "entry" && o.finding === "supported")) },
        { journey: altJourney("altA", 42, 1), observations: altEvidence("altA") },
      ],
      requirements: reqs,
      sources: SOURCES,
      now: NOW,
    });
    expect(first?.journeyId).toBe("altA");
    expect(first?.tradeoff).toMatch(/12 minutes longer \(provider-supplied times\)/);
    expect(first?.tradeoff).toMatch(/1 transfer more/);
    expect(first?.tradeoff).not.toMatch(/guarantee|safe|fully accessible/i);
  });

  it("makes no time comparison when a duration is missing", () => {
    const noTime = { ...altJourney("altC", 0.5, 1), duration: undefined };
    const results = compareCandidates({
      candidates: [
        { journey: original, observations: origEv },
        { journey: noTime, observations: altEvidence("altC") },
      ],
      requirements: reqs,
      sources: SOURCES,
      now: NOW,
    });
    expect(results.find((r) => r.journeyId === "altC")?.tradeoff).toMatch(/Travel time is not available/);
  });

  it("sums walking distance only when every walking segment is sourced", () => {
    const walkSeg = (id: string, meters?: number) => ({ id, kind: "walk" as const, label: id, essential: true, ...(meters !== undefined ? { walk: { meters, distanceBasis: "provider" as const } } : {}) });
    const known = journey({ id: "k", segments: [...journey().segments, walkSeg("w1", 100), walkSeg("w2", 250)] });
    const partial = journey({ id: "p", segments: [...journey().segments, walkSeg("w3", 100), walkSeg("w4")] });
    const [a, b] = compareCandidates({ candidates: [{ journey: known, observations: [] }, { journey: partial, observations: [] }], requirements: reqs, sources: SOURCES, now: NOW, baselineId: "k" });
    const km = [a, b].find((r) => r?.journeyId === "k")!.metrics;
    const pm = [a, b].find((r) => r?.journeyId === "p")!.metrics;
    expect(km.walkingMeters).toBe(350);
    expect(pm.walkingMeters).toBeUndefined();
  });
});
