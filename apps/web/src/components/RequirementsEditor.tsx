import { useCoverage } from "../state/coverage";
import { usePlanner } from "../state/planner";

const FEET_PER_METER = 3.28084;
const GROUP_ORDER = ["Getting around", "Entrances and doors", "Surfaces, parking and facilities"];

/**
 * The requirements a trip is checked against. Essential needs block a journey when a barrier is found.
 * Preferences are reported and never block. Anything with no evidence stays unverified, never passing.
 */
export function RequirementsEditor({ errors = {} }: { errors?: Record<string, string> }) {
  const coverage = useCoverage();
  const { draft, setDraft, setRequirement } = usePlanner();
  if (coverage.status !== "ready") return <p role="status">Loading the list of needs…</p>;
  const cov = coverage.coverage;

  return (
    <div className="req-editor">
      {GROUP_ORDER.map((group, gi) => {
        const items = cov.requirements.filter((r) => r.group === group);
        const anyIncluded = items.some((i) => draft.requirements.find((r) => r.kind === i.kind)?.included);
        const body = (
          <ul className="req-list">
            {items.map((info) => {
              const r = draft.requirements.find((x) => x.kind === info.kind);
              if (!r) return null;
              const id = `req-${info.kind}`;
              return (
                <li key={info.kind} className="req">
                  <div className="req-main">
                    <input id={id} type="checkbox" checked={r.included} onChange={(e) => setRequirement(info.kind, { included: e.target.checked })} aria-describedby={`${id}-help`} />
                    <div>
                      <label htmlFor={id} className="req-label">{info.label}</label>
                      <p className="hint" id={`${id}-help`}>{info.help}</p>
                    </div>
                  </div>
                  {r.included && (
                    <div className="req-detail">
                      <div role="radiogroup" aria-label={`${info.label}: how important`} className="seg">
                        {(["essential", "preference"] as const).map((lvl) => (
                          <label key={lvl} className="seg-opt">
                            <input type="radio" name={`${id}-level`} checked={r.level === lvl} onChange={() => setRequirement(info.kind, { level: lvl })} />
                            <span>{lvl === "essential" ? "Essential" : "Preference"}</span>
                          </label>
                        ))}
                      </div>
                      {info.kind === "max_walk" && (
                        <div className="field inline">
                          <label htmlFor="maxMeters">Longest walk (meters)</label>
                          <input id="maxMeters" type="number" inputMode="numeric" min={50} max={5000} step={10} value={r.maxMeters} onChange={(e) => setRequirement("max_walk", { maxMeters: e.target.value })} aria-invalid={!!errors["maxMeters"]} />
                          <span className="small muted">{Number(r.maxMeters) > 0 ? `about ${Math.round(Number(r.maxMeters) * FEET_PER_METER).toLocaleString()} feet` : ""}</span>
                          {errors["maxMeters"] && <p className="field-error">{errors["maxMeters"]}</p>}
                        </div>
                      )}
                      {info.kind === "door_width" && (
                        <div className="field inline">
                          <label htmlFor="minMillimeters">At least (millimeters)</label>
                          <input id="minMillimeters" type="number" inputMode="numeric" min={500} max={2000} step={5} value={r.minMillimeters} onChange={(e) => setRequirement("door_width", { minMillimeters: e.target.value })} />
                          <span className="small muted">{Number(r.minMillimeters) > 0 ? `about ${(Number(r.minMillimeters) / 25.4).toFixed(1)} inches. 815 mm is a common minimum clear width.` : ""}</span>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        );
        return gi === 0 ? (
          <fieldset key={group} aria-describedby="req-hint">
            <legend id="req-legend">{group}</legend>
            <p className="hint" id="req-hint">Essential needs block a journey when a barrier is found. Preferences are reported but never block. Anything nobody has documented stays unverified. No medical information is needed.</p>
            {body}
          </fieldset>
        ) : (
          <details key={group} className="req-group" open={anyIncluded}>
            <summary>{group}{anyIncluded ? " (some chosen)" : ""}</summary>
            {body}
          </details>
        );
      })}

      <fieldset className="avoid-kinds">
        <legend>Entrances I would rather not use</legend>
        <p className="hint">These stay listed with their evidence, but are never recommended.</p>
        <ul className="plain">
          {cov.entranceKinds.filter((k) => k.kind === "service" || k.kind === "transit" || k.kind === "other").map((k) => {
            const id = `avoid-${k.kind}`;
            const checked = draft.avoidEntranceKinds.includes(k.kind);
            return (
              <li key={k.kind} className="check-line">
                <input id={id} type="checkbox" checked={checked} onChange={(e) => setDraft({ avoidEntranceKinds: e.target.checked ? [...draft.avoidEntranceKinds, k.kind] : draft.avoidEntranceKinds.filter((x) => x !== k.kind) })} />
                <label htmlFor={id}>{k.label}</label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      {errors["requirements"] && <p className="field-error">{errors["requirements"]}</p>}
    </div>
  );
}
