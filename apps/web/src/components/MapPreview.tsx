import { lazy, Suspense, useMemo, useState } from "react";
import type { MapPoint } from "./JourneyMap";
import { computeView } from "../lib/computeView";
import { defaultArrivalTime } from "../lib/entrances";
import { useCoverage } from "../state/coverage";
import { useFixtures } from "../state/fixtures";
import { defaultDate, emptyDraft } from "../state/planner";
import { useSettings } from "../state/settings";
import { useEffect } from "react";
const JourneyMap = lazy(() => import("./JourneyMap"));
const SAMPLE = "sample-inwood";
function useDark(): boolean {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => {
      const t = document.documentElement.dataset["theme"];
      setDark(t === "dark" || (t === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches));
    };
    read();
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}
/**
 * A small map of one venue's documented entrances, from the saved evidence snapshot. It only shows where entrances are.
 * Restrictions, sources, timestamps and warnings are on the results page, which the card links to.
 */
export function MapPreview() {
  const coverage = useCoverage();
  const fixtures = useFixtures();
  const { settings } = useSettings();
  const dark = useDark();
  const [selected, setSelected] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const points = useMemo<MapPoint[]>(() => {
    if (coverage.status !== "ready" || fixtures.status !== "ready") return [];
    const sample = coverage.coverage.samples.find((s) => s.id === SAMPLE);
    if (!sample) return [];
    const draft = emptyDraft();
    draft.originId = sample.originId;
    draft.destinationId = sample.destinationId;
    draft.departAt = `${defaultDate()}T${sample.departTime}`;
    draft.requirements = draft.requirements.map((r) => ({ ...r, included: r.kind === "step_free", level: "essential" as const }));
    const out = computeView({ bundle: fixtures.bundle, entrances: fixtures.entrances, draft, live: null, selfAttested: false, arrivalTime: defaultArrivalTime(draft), closureFor: null });
    if (out.status !== "ready" || !out.view.entrance) return [];
    const { venue, choice } = out.view.entrance;
    const pts: MapPoint[] = [];
    for (const r of choice.ranked) {
      const e = venue.entrances.find((x) => x.id === r.entranceId);
      if (e?.location) pts.push({ id: r.entranceId, label: r.name, condition: r.condition, lat: e.location.lat, lon: e.location.lon });
    }
    return pts;
  }, [coverage, fixtures]);
  const show = settings.map === "on" && !failed && points.length > 0;
  return (
    <div className="mp-map">
      {show ? (
        <Suspense fallback={<div className="mp-fallback" role="status"><p className="small muted">Loading map</p></div>}>
          <JourneyMap points={points} selectedId={selected} onSelect={setSelected} dark={dark} softDark onFail={() => setFailed(true)} className="mp-canvas" padding={{ top: 56, right: 56, bottom: 56, left: 56 }} />
        </Suspense>
      ) : (
        <div className="mp-fallback" role="status">
          <p className="small muted">{settings.map === "off" ? "The map is turned off in your settings." : failed ? "The map could not load." : "Loading the saved snapshot."}</p>
        </div>
      )}
      <p className="mp-tag tag">Saved data, not live</p>
    </div>
  );
}
