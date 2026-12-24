import { ENGINE_VERSION, type Assessment, type Condition, type Observation, type Source } from "@accesschain/core";
import type { ComputedView } from "./computeView";
import type { LiveEvent } from "./live";

/** One piece of evidence an assessment relied on, kept with its source and times so the snapshot stands alone. */
export interface EvidenceItem {
  id: string;
  segmentId: string;
  requirement: string;
  finding: Observation["finding"];
  basis: Observation["basis"];
  claim: string;
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  provenance: Observation["provenance"];
  evidenceKind: string;
  retrievedAt: string;
}

/** The assessment and the evidence behind it, as it stood when a traveler saved or rechecked a journey. */
export interface Snapshot {
  /** When the traveler saved or rechecked. */
  takenAt: string;
  /** How old the evidence was: the saved capture time, or the live read. */
  evidenceAsOf: string;
  mode: "saved" | "rechecked";
  engineVersion: string;
  assessment: Assessment;
  evidence: EvidenceItem[];
  entrance: { recommendedId: string | null; status: string; summary: string } | null;
  /** What the live read did, when there was one. */
  liveRead: { ok: boolean; detail: string } | null;
}

export function buildSnapshot(view: ComputedView, observations: Map<string, Observation>, sources: Map<string, Source>, takenAt: string, liveEvents: LiveEvent[]): Snapshot {
  const seen = new Set<string>();
  const evidence: EvidenceItem[] = [];
  for (const seg of view.assessment.segments) {
    for (const r of seg.requirements) {
      for (const ref of r.evidence) {
        // A superseded reading is history, not part of what the assessment stands on now.
        if (ref.role === "superseded") continue;
        const o = observations.get(ref.observationId);
        if (!o || seen.has(o.id)) continue;
        seen.add(o.id);
        const src = sources.get(o.sourceId);
        evidence.push({ id: o.id, segmentId: o.segmentId, requirement: o.requirement, finding: o.finding, basis: o.basis, claim: o.claim, sourceId: o.sourceId, sourceName: src?.name ?? o.sourceId, sourceUrl: src?.url ?? "", provenance: o.provenance, evidenceKind: o.evidenceKind, retrievedAt: o.retrievedAt });
      }
    }
  }
  const last = liveEvents[liveEvents.length - 2] ?? liveEvents[0];
  return {
    takenAt,
    evidenceAsOf: view.asOf,
    mode: view.mode,
    engineVersion: ENGINE_VERSION,
    assessment: view.assessment,
    evidence,
    entrance: view.entrance ? { recommendedId: view.entrance.choice.recommendedId, status: view.entrance.choice.status, summary: view.entrance.choice.summary } : null,
    liveRead: view.mode === "rechecked" && last ? { ok: last.status === "ok", detail: last.detail } : null,
  };
}

export interface EvidenceChange {
  before: EvidenceItem;
  after: EvidenceItem;
}
export interface SegmentDiff {
  segmentId: string;
  label: string;
  from: Condition;
  to: Condition;
  conditionChanged: boolean;
  reasonChanged: boolean;
  explanation: string;
  added: EvidenceItem[];
  removed: EvidenceItem[];
  changed: EvidenceChange[];
}
export interface SnapshotDiff {
  previousAt: string;
  checkedAt: string;
  from: Condition;
  to: Condition;
  journeyChanged: boolean;
  /** Only segments whose condition, reason or evidence differ. */
  segments: SegmentDiff[];
  entranceChanged: { from: string | null; to: string | null } | null;
  unchanged: boolean;
}

/** Evidence from the same source, kind and requirement on the same segment is "the same slot", whatever its id. */
const slot = (e: EvidenceItem) => `${e.segmentId}|${e.requirement}|${e.sourceId}|${e.evidenceKind}${e.finding === "source_unavailable" ? "|failed" : ""}`;

export function diffSnapshots(prev: Snapshot, next: Snapshot): SnapshotDiff {
  const prevBy = new Map(prev.evidence.map((e) => [slot(e), e]));
  const nextBy = new Map(next.evidence.map((e) => [slot(e), e]));
  const segments: SegmentDiff[] = [];
  const ids = new Set([...prev.assessment.segments.map((s) => s.segmentId), ...next.assessment.segments.map((s) => s.segmentId)]);
  for (const id of ids) {
    const a = prev.assessment.segments.find((s) => s.segmentId === id);
    const b = next.assessment.segments.find((s) => s.segmentId === id);
    if (!b) continue;
    const added: EvidenceItem[] = [];
    const removed: EvidenceItem[] = [];
    const changed: EvidenceChange[] = [];
    for (const [k, after] of nextBy) {
      if (after.segmentId !== id) continue;
      const before = prevBy.get(k);
      if (!before) added.push(after);
      else if (before.finding !== after.finding || before.claim !== after.claim || before.basis !== after.basis) changed.push({ before, after });
    }
    for (const [k, before] of prevBy) if (before.segmentId === id && !nextBy.has(k)) removed.push(before);
    const conditionChanged = (a?.condition ?? "unverified") !== b.condition;
    const reasonChanged = (a?.reasonCode ?? "") !== b.reasonCode;
    if (conditionChanged || reasonChanged || added.length || removed.length || changed.length) {
      segments.push({ segmentId: id, label: b.label, from: a?.condition ?? "unverified", to: b.condition, conditionChanged, reasonChanged, explanation: b.explanation, added, removed, changed });
    }
  }
  const entranceChanged = (prev.entrance?.recommendedId ?? null) !== (next.entrance?.recommendedId ?? null) || (prev.entrance?.status ?? null) !== (next.entrance?.status ?? null)
    ? { from: prev.entrance ? `${prev.entrance.status}: ${prev.entrance.summary}` : null, to: next.entrance ? `${next.entrance.status}: ${next.entrance.summary}` : null }
    : null;
  return {
    previousAt: prev.takenAt,
    checkedAt: next.takenAt,
    from: prev.assessment.condition,
    to: next.assessment.condition,
    journeyChanged: prev.assessment.condition !== next.assessment.condition,
    segments,
    entranceChanged,
    unchanged: segments.length === 0 && !entranceChanged && prev.assessment.condition === next.assessment.condition,
  };
}
