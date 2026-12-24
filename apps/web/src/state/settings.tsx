import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export interface Settings {
  theme: "system" | "light" | "dark";
  contrast: "system" | "high";
  text: "normal" | "large";
  motion: "system" | "reduce";
  ari: "on" | "minimized" | "off";
  /** Loads map tiles from a third-party tile server. Off keeps every request on this site and the data feeds. */
  map: "on" | "off";
}

export const DEFAULT_SETTINGS: Settings = { theme: "system", contrast: "system", text: "normal", motion: "system", ari: "on", map: "on" };
export const SETTINGS_KEY = "accesschain.settings.v1";

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      theme: ["system", "light", "dark"].includes(parsed.theme ?? "") ? (parsed.theme as Settings["theme"]) : "system",
      contrast: parsed.contrast === "high" ? "high" : "system",
      text: parsed.text === "large" ? "large" : "normal",
      motion: parsed.motion === "reduce" ? "reduce" : "system",
      ari: parsed.ari === "off" || parsed.ari === "minimized" ? parsed.ari : "on",
      map: parsed.map === "off" ? "off" : "on",
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Writes the settings onto <html> so CSS can react. Runs before first paint in main.tsx. */
export function applySettings(settings: Settings): void {
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.contrast = settings.contrast;
  root.dataset.text = settings.text;
  root.dataset.motion = settings.motion;
}

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
}
const SettingsContext = createContext<Ctx | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(loadSettings);
  useEffect(() => {
    applySettings(settings);
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      /* storage may be blocked; settings then last for this visit only */
    }
  }, [settings]);
  const value = useMemo<Ctx>(
    () => ({ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })), reset: () => setSettings(DEFAULT_SETTINGS) }),
    [settings],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error("useSettings must be used inside SettingsProvider");
  return ctx;
}
