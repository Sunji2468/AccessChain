import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { RequirementKind } from "@accesschain/core";
import { setProposeHandler, type Proposal } from "../agent/bridge";
import type { Coverage, EntranceKind } from "../data/types";

export interface RequirementDraft {
  kind: RequirementKind;
  included: boolean;
  level: "essential" | "preference";
  maxMeters: string;
  minMillimeters: string;
}

export interface Draft {
  originId: string;
  originText: string;
  destinationId: string;
  destinationText: string;
  departAt: string;
  returnAt: string;
  requirements: RequirementDraft[];
  /** Entrance kinds the traveler would rather not use. They are shown but never recommended. */
  avoidEntranceKinds: EntranceKind[];
}

export const OTHER = "__other__";
export const REQUIREMENT_ORDER: RequirementKind[] = ["step_free", "elevator_access", "wheelchair_vehicle", "avoid_stairs", "max_walk", "rest_opportunity", "independent_entry", "automatic_door", "door_width", "smooth_surface", "accessible_parking", "accessible_restroom"];
const KINDS = REQUIREMENT_ORDER;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
/** Tomorrow's date as YYYY-MM-DD in the visitor's time zone. A date to start from, not a claim about service. */
export function defaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function emptyDraft(): Draft {
  return {
    originId: "",
    originText: "",
    destinationId: "",
    destinationText: "",
    departAt: "",
    returnAt: "",
    requirements: KINDS.map((kind) => ({ kind, included: false, level: "essential" as const, maxMeters: kind === "max_walk" ? "400" : "", minMillimeters: kind === "door_width" ? "815" : "" })),
    avoidEntranceKinds: [],
  };
}

export function withTime(existing: string, time: string): string {
  const date = existing.includes("T") ? existing.split("T")[0]! : defaultDate();
  return `${date}T${time}`;
}

interface Ctx {
  draft: Draft;
  setDraft: (patch: Partial<Draft>) => void;
  setRequirement: (kind: RequirementKind, patch: Partial<RequirementDraft>) => void;
  reset: () => void;
  applySample: (id: string, coverage: Coverage) => void;
  /** Loads a whole saved request: places, times and needs. */
  loadRequest: (request: Pick<Draft, "originId" | "destinationId" | "departAt" | "returnAt" | "requirements" | "avoidEntranceKinds">) => void;
  /** Replaces only the requirement choices. Places and times are left alone. */
  applyRequirements: (requirements: RequirementDraft[], avoidEntranceKinds: EntranceKind[]) => void;
  proposal: Proposal | null;
  applyProposal: () => void;
  dismissProposal: () => void;
}

const PlannerContext = createContext<Ctx | null>(null);

/** Planner state lives in memory only. Nothing about a trip is written to storage by this provider. */
export function PlannerProvider({ children }: { children: ReactNode }) {
  const [draft, setDraftState] = useState<Draft>(emptyDraft);
  const [proposal, setProposal] = useState<Proposal | null>(null);

  useEffect(() => {
    setProposeHandler(setProposal);
    return () => setProposeHandler(null);
  }, []);

  const setDraft = useCallback((patch: Partial<Draft>) => setDraftState((d) => ({ ...d, ...patch })), []);
  const setRequirement = useCallback(
    (kind: RequirementKind, patch: Partial<RequirementDraft>) =>
      setDraftState((d) => ({ ...d, requirements: d.requirements.map((r) => (r.kind === kind ? { ...r, ...patch } : r)) })),
    [],
  );
  const reset = useCallback(() => {
    setDraftState(emptyDraft());
    setProposal(null);
  }, []);

  const applySample = useCallback((id: string, coverage: Coverage) => {
    const sample = coverage.samples.find((s) => s.id === id);
    if (!sample) return;
    const date = defaultDate();
    setDraftState((d) => ({
      ...d,
      originId: sample.originId,
      originText: "",
      destinationId: sample.destinationId,
      destinationText: "",
      departAt: `${date}T${sample.departTime}`,
      returnAt: sample.returnTime ? `${date}T${sample.returnTime}` : "",
      requirements: d.requirements.map((r) => ({ ...r, included: r.kind === "step_free", level: "essential" })),
    }));
    setProposal(null);
  }, []);

  const loadRequest = useCallback<Ctx["loadRequest"]>((r) => {
    setDraftState((d) => ({ ...d, originId: r.originId, originText: "", destinationId: r.destinationId, destinationText: "", departAt: r.departAt, returnAt: r.returnAt, avoidEntranceKinds: [...r.avoidEntranceKinds], requirements: emptyDraft().requirements.map((blank) => ({ ...blank, ...(r.requirements.find((x) => x.kind === blank.kind) ?? {}) })) }));
    setProposal(null);
  }, []);

  const applyRequirements = useCallback((requirements: RequirementDraft[], avoidEntranceKinds: EntranceKind[]) => {
    setDraftState((d) => ({
      ...d,
      requirements: emptyDraft().requirements.map((blank) => ({ ...blank, ...(requirements.find((r) => r.kind === blank.kind) ?? {}) })),
      avoidEntranceKinds: [...avoidEntranceKinds],
    }));
  }, []);

  const applyProposal = useCallback(() => {
    if (!proposal) return;
    setDraftState((d) => {
      const next: Draft = { ...d, requirements: d.requirements.map((r) => ({ ...r })) };
      if (proposal.originId) Object.assign(next, { originId: proposal.originId, originText: "" });
      if (proposal.destinationId) Object.assign(next, { destinationId: proposal.destinationId, destinationText: "" });
      if (proposal.departTime) next.departAt = withTime(d.departAt, proposal.departTime);
      if (proposal.returnTime) next.returnAt = withTime(d.returnAt || d.departAt, proposal.returnTime);
      for (const req of proposal.requirements) {
        const target = next.requirements.find((r) => r.kind === req.kind);
        if (!target) continue;
        target.included = true;
        target.level = req.level;
        if (req.maxMeters) target.maxMeters = String(req.maxMeters);
      }
      return next;
    });
    setProposal(null);
  }, [proposal]);

  const value = useMemo<Ctx>(
    () => ({ draft, setDraft, setRequirement, reset, applySample, loadRequest, applyRequirements, proposal, applyProposal, dismissProposal: () => setProposal(null) }),
    [draft, setDraft, setRequirement, reset, applySample, loadRequest, applyRequirements, proposal, applyProposal],
  );
  return <PlannerContext.Provider value={value}>{children}</PlannerContext.Provider>;
}

export function usePlanner(): Ctx {
  const ctx = useContext(PlannerContext);
  if (!ctx) throw new Error("usePlanner must be used inside PlannerProvider");
  return ctx;
}
