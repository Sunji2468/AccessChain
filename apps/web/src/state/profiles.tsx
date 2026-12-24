import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { EntranceKind } from "../data/types";
import type { RequirementDraft } from "./planner";

/**
 * A reusable set of requirements. It holds only the requirements a traveler chose: no diagnosis,
 * no medical history, no name or address. It stays in this browser unless the traveler exports it.
 */
export interface Profile {
  id: string;
  name: string;
  requirements: RequirementDraft[];
  avoidEntranceKinds: EntranceKind[];
  updatedAt: string;
}
interface Stored {
  version: 1;
  profiles: Profile[];
  defaultId: string | null;
}

export const PROFILES_KEY = "accesschain.profiles.v1";
const EMPTY: Stored = { version: 1, profiles: [], defaultId: null };

export function loadProfiles(storage: Pick<Storage, "getItem"> = localStorage): Stored {
  try {
    const raw = storage.getItem(PROFILES_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Stored;
    if (parsed.version !== 1 || !Array.isArray(parsed.profiles)) return EMPTY;
    return { version: 1, profiles: parsed.profiles.filter((p) => p && typeof p.id === "string" && typeof p.name === "string" && Array.isArray(p.requirements)), defaultId: parsed.defaultId ?? null };
  } catch {
    return EMPTY;
  }
}

/** Only the chosen requirements are kept. Free text never enters a profile except its own name. */
export function sanitizeRequirements(list: RequirementDraft[]): RequirementDraft[] {
  return list.filter((r) => r.included).map((r) => ({ kind: r.kind, included: true, level: r.level, maxMeters: r.maxMeters, minMillimeters: r.minMillimeters }));
}

interface Ctx {
  profiles: Profile[];
  defaultId: string | null;
  save: (name: string, requirements: RequirementDraft[], avoid: EntranceKind[], id?: string) => Profile;
  rename: (id: string, name: string) => void;
  remove: (id: string) => void;
  setDefault: (id: string | null) => void;
  clear: () => void;
}
const ProfilesContext = createContext<Ctx | null>(null);

export function ProfilesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Stored>(loadProfiles);
  useEffect(() => {
    try {
      if (state.profiles.length === 0 && state.defaultId === null) localStorage.removeItem(PROFILES_KEY);
      else localStorage.setItem(PROFILES_KEY, JSON.stringify(state));
    } catch {
      /* storage blocked: profiles last for this visit only */
    }
  }, [state]);

  const save = useCallback<Ctx["save"]>((name, requirements, avoid, id) => {
    const profile: Profile = { id: id ?? `p-${Date.now().toString(36)}`, name: name.trim().slice(0, 60) || "My needs", requirements: sanitizeRequirements(requirements), avoidEntranceKinds: [...avoid], updatedAt: new Date().toISOString() };
    setState((s) => ({ ...s, profiles: s.profiles.some((p) => p.id === profile.id) ? s.profiles.map((p) => (p.id === profile.id ? profile : p)) : [...s.profiles, profile] }));
    return profile;
  }, []);
  const value = useMemo<Ctx>(
    () => ({
      profiles: state.profiles,
      defaultId: state.defaultId,
      save,
      rename: (id, name) => setState((s) => ({ ...s, profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: name.trim().slice(0, 60) || p.name, updatedAt: new Date().toISOString() } : p)) })),
      remove: (id) => setState((s) => ({ ...s, profiles: s.profiles.filter((p) => p.id !== id), defaultId: s.defaultId === id ? null : s.defaultId })),
      setDefault: (id) => setState((s) => ({ ...s, defaultId: id })),
      clear: () => setState(EMPTY),
    }),
    [state, save],
  );
  return <ProfilesContext.Provider value={value}>{children}</ProfilesContext.Provider>;
}

export function useProfiles(): Ctx {
  const ctx = useContext(ProfilesContext);
  if (!ctx) throw new Error("useProfiles must be used inside ProfilesProvider");
  return ctx;
}
