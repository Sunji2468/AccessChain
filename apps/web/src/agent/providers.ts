/**
 * Model providers a visitor can use with their own key. The routers and key prefixes mirror the reference runtime's
 * own list (vendor/agentify-website/runtime/ui.js), so a key is sent to the router its provider uses and nowhere else.
 */
export interface Provider {
  id: string;
  name: string;
  router: string;
  model: string;
  keyPrefixes: string[];
  keyUrl: string;
}
export const PROVIDERS: Provider[] = [
  { id: "otari", name: "Otari (US)", router: "https://api.otari.ai/api/v1", model: "", keyPrefixes: ["otk_"], keyUrl: "https://otari.ai" },
  { id: "otari-eu", name: "Otari (EU)", router: "https://eu.api.otari.ai/api/v1", model: "", keyPrefixes: ["otk_v1_eu_"], keyUrl: "https://otari.ai" },
  { id: "google", name: "Google AI Studio", router: "https://generativelanguage.googleapis.com/v1beta/openai", model: "models/gemini-3.8-flash", keyPrefixes: ["AIza", "AQ."], keyUrl: "https://aistudio.google.com/apikey" },
  { id: "groq", name: "Groq", router: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-120b", keyPrefixes: ["gsk_"], keyUrl: "https://console.groq.com/keys" },
  { id: "openrouter", name: "OpenRouter", router: "https://openrouter.ai/api/v1", model: "", keyPrefixes: ["sk-or-"], keyUrl: "https://openrouter.ai/settings/keys" },
  { id: "openai", name: "OpenAI", router: "https://api.openai.com/v1", model: "gpt-5.5", keyPrefixes: ["sk-proj-", "sk-svcacct-", "sk-"], keyUrl: "https://platform.openai.com/api-keys" },
  { id: "anthropic", name: "Anthropic", router: "https://api.anthropic.com/v1", model: "claude-sonnet-4-6", keyPrefixes: ["sk-ant-"], keyUrl: "https://console.anthropic.com/settings/keys" },
];
/** The provider whose longest key prefix matches, so an EU key finds the EU gateway. */
export function providerForKey(key: string): Provider | null {
  const k = key.trim();
  let best: Provider | null = null;
  let len = 0;
  for (const p of PROVIDERS) for (const prefix of p.keyPrefixes) if (k.startsWith(prefix) && prefix.length > len) { best = p; len = prefix.length; }
  return best;
}
export const providerById = (id: string): Provider | undefined => PROVIDERS.find((p) => p.id === id);
export function hostOf(url: string): string {
  try { return new URL(url).host; } catch { return url; }
}
