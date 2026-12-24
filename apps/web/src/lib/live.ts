import type { Observation } from "@accesschain/core";
import type { FixtureJourney } from "../data/fixtureTypes";

export const OUTAGE_FEED = "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json";

interface Outage {
  equipment: string;
  outagedate: string;
  estimatedreturntoservice?: string;
  reason?: string;
  isupcomingoutage: "Y" | "N";
}

export interface LiveEvent {
  at: string;
  label: string;
  status: "ok" | "error";
  detail: string;
}

export interface LiveResult {
  observations: Observation[];
  events: LiveEvent[];
  ok: boolean;
}

const equipmentSegments = (entry: FixtureJourney) =>
  Object.entries(entry.segmentMeta).filter(([, m]) => (m.equipment?.length ?? 0) > 0);

/**
 * Re-reads the MTA outage feed in the browser and turns it into equipment observations for each
 * segment that depends on an elevator. A failed read becomes an `unavailable` observation, never a guess.
 * The feed lists outages only, so an elevator with no listing is reported as "no report", not "working".
 */
export async function readLiveEquipment(entries: FixtureJourney[], fetchImpl: typeof fetch = fetch, now: () => Date = () => new Date()): Promise<LiveResult> {
  const at = now().toISOString();
  const events: LiveEvent[] = [];
  let outages: Outage[];
  try {
    const response = await fetchImpl(OUTAGE_FEED, { credentials: "omit", cache: "no-store" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    outages = (await response.json()) as Outage[];
    if (!Array.isArray(outages)) throw new Error("The feed did not return a list of outages.");
    events.push({ at, label: "Read MTA elevator and escalator outage feed", status: "ok", detail: `${outages.length} listed outages. Source: ${OUTAGE_FEED}` });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    events.push({ at, label: "Read MTA elevator and escalator outage feed", status: "error", detail: `Could not retrieve it: ${reason}. No replacement data was used.` });
    const observations: Observation[] = [];
    for (const entry of entries) {
      for (const [segmentId] of equipmentSegments(entry)) {
        observations.push({
          id: `live.${entry.id}.${segmentId}`, segmentId, requirement: "step_free", finding: "source_unavailable", basis: "failure", evidenceKind: "equipment_status",
          claim: "The MTA outage feed could not be read just now.", failureReason: reason, sourceId: "mta-equipment", provenance: "unavailable", retrievedAt: at,
        });
      }
    }
    return { observations, events, ok: false };
  }

  const byId = new Map(outages.map((o) => [o.equipment, o]));
  const observations: Observation[] = [];
  for (const entry of entries) {
    for (const [segmentId, meta] of equipmentSegments(entry)) {
      const ids = (meta.equipment ?? []).map((e) => e.no);
      let blocked: string | null = null;
      const notes: string[] = [];
      for (const eq of meta.equipment ?? []) {
        const o = byId.get(eq.no);
        if (!o) continue;
        if (o.isupcomingoutage === "N") {
          const text = `${eq.no} (${eq.serving ?? "equipment"}) is out of service since ${o.outagedate}${o.estimatedreturntoservice ? `, estimated return ${o.estimatedreturntoservice}` : ""}. Reason listed: ${o.reason ?? "not given"}.`;
          if (!eq.redundant) blocked = text;
          else notes.push(`${text} An adjacent elevator is listed as an alternative.`);
        } else {
          notes.push(`${eq.no} has an outage scheduled to begin ${o.outagedate}.`);
        }
      }
      const base = { id: `live.${entry.id}.${segmentId}`, segmentId, requirement: "step_free" as const, evidenceKind: "equipment_status" as const, sourceId: "mta-equipment", provenance: "live" as const, retrievedAt: at };
      if (blocked) {
        observations.push({ ...base, finding: "barrier", basis: "positive_statement", claim: blocked, excerpt: `Read live at ${at}` });
      } else {
        observations.push({ ...base, finding: "unknown", basis: "absence_of_report", claim: `No current outage is listed for ${ids.join(", ")} right now. The feed lists outages only, so this is not confirmation that the equipment works.${notes.length ? ` ${notes.join(" ")}` : ""}`, excerpt: `Checked ${outages.length} listed outages.` });
      }
    }
  }
  events.push({ at, label: "Built equipment observations", status: "ok", detail: `${observations.length} observations for ${entries.length} journey option${entries.length === 1 ? "" : "s"}.` });
  return { observations, events, ok: true };
}
