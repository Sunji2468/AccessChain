import { PROVIDERS, providerById, providerForKey, type Provider } from "./providers";
/**
 * The visitor's own model settings. The key lives in memory for this tab. It is written to this browser's storage
 * only when the visitor ticks "Remember on this device", and it is never put in a URL, a prompt or a file.
 */
export interface ModelSettings {
  providerId: string;
  model: string;
  key: string;
  remember: boolean;
}
const STORE = "accesschain.model.v1";
type Listener = () => void;
let current: ModelSettings | null = null;
let loaded = false;
const listeners = new Set<Listener>();
function load(): void {
  if (loaded) return;
  loaded = true;
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return;
    const p = JSON.parse(raw) as Partial<ModelSettings>;
    if (typeof p.key === "string" && p.key && typeof p.providerId === "string" && providerById(p.providerId)) {
      current = { providerId: p.providerId, model: typeof p.model === "string" ? p.model : "", key: p.key, remember: true };
    }
  } catch {
    current = null;
  }
}
export function getModelSettings(): ModelSettings | null {
  load();
  return current;
}
export function subscribeModelSettings(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}
export function setModelSettings(next: ModelSettings | null): void {
  load();
  current = next && next.key.trim() ? { ...next, key: next.key.trim(), model: next.model.trim() } : null;
  try {
    if (current?.remember) localStorage.setItem(STORE, JSON.stringify(current));
    else localStorage.removeItem(STORE);
  } catch {
    /* storage unavailable: the key then lives in memory only */
  }
  listeners.forEach((l) => l());
}
export function resolvedProvider(s: ModelSettings): Provider {
  return providerById(s.providerId) ?? providerForKey(s.key) ?? PROVIDERS[0]!;
}
