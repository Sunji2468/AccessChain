import { describe, expect, it } from "vitest";
import { PROFILES_KEY, loadProfiles, sanitizeRequirements } from "./profiles";
import { emptyDraft } from "./planner";

const store = (value: string | null) => ({ getItem: (k: string) => (k === PROFILES_KEY ? value : null) });

describe("profile storage", () => {
  it("reads nothing from corrupt or foreign data", () => {
    expect(loadProfiles(store("{not json"))).toEqual({ version: 1, profiles: [], defaultId: null });
    expect(loadProfiles(store(JSON.stringify({ version: 2, profiles: [] }))).profiles).toEqual([]);
    expect(loadProfiles(store(null)).profiles).toEqual([]);
  });
  it("drops malformed profile entries", () => {
    const loaded = loadProfiles(store(JSON.stringify({ version: 1, defaultId: null, profiles: [{ id: "a", name: "ok", requirements: [] }, { nope: true }, null] })));
    expect(loaded.profiles.map((p) => p.id)).toEqual(["a"]);
  });
  it("keeps only the chosen requirements and nothing else", () => {
    const d = emptyDraft();
    d.requirements = d.requirements.map((r) => (r.kind === "step_free" ? { ...r, included: true } : r));
    const kept = sanitizeRequirements(d.requirements);
    expect(kept.map((r) => r.kind)).toEqual(["step_free"]);
    expect(Object.keys(kept[0]!).sort()).toEqual(["included", "kind", "level", "maxMeters", "minMillimeters"]);
  });
});
