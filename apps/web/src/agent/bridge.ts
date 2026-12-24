import type { Coverage } from "../data/types";

/**
 * The page object the agents' registered site actions call (public/site-actions.js reads
 * globalThis.AccessChainPage). The app's own form code and the agents use the same methods.
 */
export interface Proposal {
  originId?: string;
  destinationId?: string;
  departTime?: string;
  returnTime?: string;
  requirements: Array<{ kind: string; level: "essential" | "preference"; maxMeters?: number }>;
  proposedAt: string;
}

type ProposeHandler = (proposal: Proposal) => void;

import type { EntranceChoice, Source } from "@accesschain/core";
import type { VenueEntranceData } from "../data/fixtureTypes";

export interface EntranceContext {
  data: VenueEntranceData;
  choice: EntranceChoice;
  arrival: { day: number; time: string };
  asOf: string;
  sources: Source[];
}
let entranceProvider: ((venueId?: string) => EntranceContext | null) | null = null;
export function setEntranceProvider(next: typeof entranceProvider): void {
  entranceProvider = next;
}

const TIME = /^([01][0-9]|2[0-3]):[0-5][0-9]$/;
const KINDS = new Set(["step_free", "wheelchair_vehicle", "max_walk", "accessible_restroom", "rest_opportunity", "avoid_stairs", "independent_entry"]);

let handler: ProposeHandler | null = null;
let coverage: Coverage | null = null;

export function setProposeHandler(next: ProposeHandler | null): void {
  handler = next;
}

export function installPageObject(next: Coverage): void {
  coverage = next;
  const starts = next.locations.filter((l) => l.role === "start");
  const destinations = next.locations.filter((l) => l.role === "destination");
  (globalThis as unknown as { AccessChainPage: unknown }).AccessChainPage = {
    listSupportedJourneys: () => ({
      provenance: "request-preset",
      journeys: next.samples.map((s) => ({ id: s.id, label: s.label, originId: s.originId, destinationId: s.destinationId })),
    }),
    listSupportedLocations: () => ({
      coverage: next.coverage,
      locations: next.locations.map((l) => ({ id: l.id, label: l.label, role: l.role, kind: l.kind })),
    }),
    locationIds: () => ({ starts: starts.map((l) => l.id), destinations: destinations.map((l) => l.id) }),
    proposeJourneyRequest: (args: Record<string, unknown>) => proposeJourneyRequest(args),
    getVenueEntrances: (args: { venueId?: string }) => getVenueEntrances(args.venueId),
    assessVenueEntrances: (args: { venueId?: string }) => assessVenueEntrances(args.venueId),
  };
}

export function proposeJourneyRequest(args: Record<string, unknown>) {
  if (!coverage) return { ok: false, reason: "The page has not loaded its supported places yet." };
  for (const field of ["departTime", "returnTime"] as const) {
    const value = args[field];
    if (value !== undefined && (typeof value !== "string" || !TIME.test(value))) {
      return { ok: false, reason: `${field} must be HH:MM on a 24-hour clock.`, field };
    }
  }
  const requirements: Proposal["requirements"] = [];
  for (const raw of (args["requirements"] as Array<Record<string, unknown>> | undefined) ?? []) {
    const kind = String(raw["kind"]);
    if (!KINDS.has(kind)) return { ok: false, reason: `Unknown requirement ${kind}.`, field: "requirements" };
    const level = raw["level"] === "preference" ? "preference" : "essential";
    const maxMeters = typeof raw["maxMeters"] === "number" ? raw["maxMeters"] : undefined;
    if (kind === "max_walk" && !maxMeters) return { ok: false, reason: "max_walk needs maxMeters.", field: "requirements" };
    requirements.push({ kind, level, ...(maxMeters ? { maxMeters } : {}) });
  }
  const proposal: Proposal = {
    originId: typeof args["originId"] === "string" ? args["originId"] : undefined,
    destinationId: typeof args["destinationId"] === "string" ? args["destinationId"] : undefined,
    departTime: typeof args["departTime"] === "string" ? args["departTime"] : undefined,
    returnTime: typeof args["returnTime"] === "string" ? args["returnTime"] : undefined,
    requirements,
    proposedAt: new Date().toISOString(),
  };
  if (!handler) return { ok: false, reason: "The planning form is not open, so there is nowhere to show a proposal." };
  handler(proposal);
  return { ok: true, status: "awaiting_user_review", applied: false, note: "Shown on the planning form. Nothing changes until the visitor applies it.", proposal };
}

const SRC_NAME = (sources: Source[], id: string) => sources.find((s) => s.id === id)?.name ?? id;

/** What is documented about each entrance, as plain records. No condition is decided here. */
export function getVenueEntrances(venueId?: string) {
  const ctx = entranceProvider?.(venueId);
  if (!ctx) return { ok: false, reason: "No assessed journey with entrance data is open. Open an assessment first." };
  return {
    ok: true,
    venueId: ctx.data.venueId,
    venue: ctx.data.label,
    entrances: ctx.data.entrances.map((e) => ({
      id: e.id, name: e.name, kind: e.kind, level: e.levelOrFloor ?? null, description: e.description ?? null,
      location: e.location ? { lat: e.location.lat, lon: e.location.lon, basis: e.location.basis, source: SRC_NAME(ctx.sources, e.location.sourceId) } : null,
      openingWindows: e.openingWindows ?? null, hoursCoverage: e.hoursCoverage ?? null,
      documented: ctx.data.observations.filter((o) => o.segmentId.startsWith(`ent.${e.id}.`)).map((o) => ({ requirement: o.requirement, finding: o.finding, claim: o.claim, scope: o.scope ?? "entrance", source: SRC_NAME(ctx.sources, o.sourceId), provenance: o.provenance, retrievedAt: o.retrievedAt })),
    })),
    notes: ctx.data.notes,
  };
}

/** The deterministic engine's result for the entrances. Agents report it and cannot change it. */
export function assessVenueEntrances(venueId?: string) {
  const ctx = entranceProvider?.(venueId);
  if (!ctx) return { ok: false, reason: "No assessed journey with entrance data is open. Open an assessment first." };
  const { choice } = ctx;
  return {
    ok: true,
    venue: ctx.data.label,
    assumedArrival: `${ctx.arrival.time} (day ${ctx.arrival.day} of the week). The arrival time is chosen by the traveler, not predicted.`,
    assessedAt: ctx.asOf,
    status: choice.status,
    recommendedEntranceId: choice.recommendedId,
    summary: choice.summary,
    primaryEntranceProblem: choice.primaryProblem,
    entrances: choice.ranked.map((r) => ({ id: r.entranceId, name: r.name, condition: r.condition, reasonCode: r.reasonCode, openAtArrival: r.opening.state, toConfirm: r.outstanding })),
    reminder: "Conditions can change. This reports available evidence and is not a guarantee.",
  };
}
