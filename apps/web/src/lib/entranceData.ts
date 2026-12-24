import { recordToEngineInput, validateEntranceRecord } from "@accesschain/core";
import type { EntrancesBundle, RawEntrancesBundle } from "../data/fixtureTypes";

/**
 * Turns the stored entrance records into engine input. Every record goes through the same validator
 * that is published for outside users. A record that fails validation is rejected, not repaired.
 */
export function loadEntrances(raw: RawEntrancesBundle): EntrancesBundle {
  const venues: EntrancesBundle["venues"] = {};
  for (const [venueId, entry] of Object.entries(raw.venues)) {
    const result = validateEntranceRecord(entry.record);
    if (!result.ok || !result.record) {
      throw new Error(`Entrance record for ${venueId} is invalid: ${result.issues.filter((i) => i.severity === "error").map((i) => `${i.path} ${i.message}`).join("; ")}`);
    }
    const input = recordToEngineInput(result.record);
    venues[venueId] = { venueId, label: result.record.venue.label, record: result.record, entrances: input.entrances, observations: input.observations, osmCandidates: entry.osmCandidates, notes: result.record.notes ?? [] };
  }
  return { schema: raw.schema, capturedAt: raw.capturedAt, venues };
}
