import type { Assessment, Condition } from "./schema.js";

export interface SegmentChange {
  segmentId: string;
  label: string;
  from: Condition;
  to: Condition;
  reasonCode: string;
  explanation: string;
  /** Observation ids newly relied on, and ids no longer relied on. */
  evidenceAdded: string[];
  evidenceRemoved: string[];
}

export interface AssessmentDiff {
  journeyChanged: boolean;
  from: Condition;
  to: Condition;
  changes: SegmentChange[];
}

function evidenceIds(a: Assessment["segments"][number] | undefined): Set<string> {
  return new Set((a?.requirements ?? []).flatMap((r) => r.evidence.map((e) => e.observationId)));
}

/**
 * Reports which segments changed between two assessments of the same journey and why.
 * A segment counts as changed when its condition or reason code changed.
 */
export function diffAssessments(previous: Assessment, next: Assessment): AssessmentDiff {
  const changes: SegmentChange[] = [];
  for (const seg of next.segments) {
    const before = previous.segments.find((s) => s.segmentId === seg.segmentId);
    if (before && before.condition === seg.condition && before.reasonCode === seg.reasonCode) continue;
    const oldIds = evidenceIds(before);
    const newIds = evidenceIds(seg);
    changes.push({
      segmentId: seg.segmentId,
      label: seg.label,
      from: before?.condition ?? "unverified",
      to: seg.condition,
      reasonCode: seg.reasonCode,
      explanation: seg.explanation,
      evidenceAdded: [...newIds].filter((id) => !oldIds.has(id)),
      evidenceRemoved: [...oldIds].filter((id) => !newIds.has(id)),
    });
  }
  return { journeyChanged: previous.condition !== next.condition, from: previous.condition, to: next.condition, changes };
}
