import { useState } from "react";
import { SETTINGS_KEY, useSettings, type Settings } from "../state/settings";
import { PROFILES_KEY, useProfiles } from "../state/profiles";
import { JOURNEYS_KEY, useSaved } from "../state/saved";

function Choice<K extends keyof Settings>({ name, legend, value, options, onChange, hint }: {
  name: K; legend: string; value: Settings[K]; options: Array<[Settings[K], string]>; onChange: (v: Settings[K]) => void; hint?: string;
}) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {hint && <p className="hint">{hint}</p>}
      <div className="seg" role="radiogroup" aria-label={legend}>
        {options.map(([v, label]) => (
          <label key={String(v)} className="seg-opt">
            <input type="radio" name={String(name)} checked={value === v} onChange={() => onChange(v)} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function SettingsPage() {
  const { settings, update, reset } = useSettings();
  const profiles = useProfiles();
  const savedStore = useSaved();
  const [cleared, setCleared] = useState("");
  function clearAll() {
    const removed: string[] = [];
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("accesschain.")) {
        localStorage.removeItem(key);
        removed.push(key);
      }
    }
    reset();
    profiles.clear();
    savedStore.clear();
    setCleared(`Cleared ${removed.length} saved item${removed.length === 1 ? "" : "s"} and restored default settings.`);
  }
  return (
    <div className="wrap section settings">
      <p className="eyebrow">Settings</p>
      <h1>Display, motion and Ari</h1>
      <Choice name="theme" legend="Theme" value={settings.theme} onChange={(v) => update({ theme: v })} options={[["system", "Match my device"], ["light", "Light"], ["dark", "Dark"]]} />
      <Choice name="contrast" legend="Contrast" value={settings.contrast} onChange={(v) => update({ contrast: v })} options={[["system", "Standard"], ["high", "High contrast"]]} />
      <Choice name="text" legend="Text size" value={settings.text} onChange={(v) => update({ text: v })} options={[["normal", "Standard"], ["large", "Large"]]} hint="Browser zoom also works everywhere." />
      <Choice name="motion" legend="Motion" value={settings.motion} onChange={(v) => update({ motion: v })} options={[["system", "Match my device"], ["reduce", "Reduce motion"]]} />
      <Choice name="ari" legend="Ari, the travel companion" value={settings.ari} onChange={(v) => update({ ari: v })} options={[["on", "Show Ari"], ["minimized", "Minimize Ari"], ["off", "Turn Ari off"]]} hint="Every feature works without Ari." />

      <Choice name="map" legend="Map" value={settings.map} onChange={(v) => update({ map: v })} options={[["on", "Show the map"], ["off", "List only"]]} hint="The map loads tiles from OpenFreeMap, which sees your IP address. Choose List only to avoid that. Everything on the map is also in the list." />

      <section id="privacy" aria-labelledby="privacy-title">
        <h2 id="privacy-title">What is stored on this device</h2>
        <ul>
          <li>Your display settings, in this browser only, under <code>{SETTINGS_KEY}</code>.</li>
          <li>Accessibility profiles you save, under <code>{PROFILES_KEY}</code>. A profile holds only the needs you chose and the name you gave it.</li>
          <li>Saved journeys and saved places, under <code>{JOURNEYS_KEY}</code>: place ids from the supported lists, times, your chosen needs, and the evidence each assessment used. No typed address is stored.</li>
          <li>The journey form is kept in memory while the page is open and is not written to storage. A page reload clears it.</li>
          <li>Ari sends only the text you type to the agent network running in this browser. In demonstration mode nothing leaves your device. If you later add a model key, the key stays in this browser and goes only to the router you choose.</li>
          <li>No account, cookies for tracking, or analytics are used.</li>
        </ul>
        <div className="btn-row">
          <button type="button" className="btn secondary" onClick={clearAll}>Clear saved data</button>
          <button type="button" className="btn secondary" onClick={() => {
            const data = { exportedAt: new Date().toISOString(), note: "Your AccessChain data from this browser.", profiles: profiles.profiles, journeys: savedStore.journeys, places: savedStore.places };
            const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = "accesschain-my-data.json";
            a.click();
            URL.revokeObjectURL(url);
          }}>Download my data</button>
        </div>
        <p role="status" className="small">{cleared}</p>
      </section>
    </div>
  );
}
