import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import type { Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { CONDITION_LABEL, type Condition } from "@accesschain/core";

export interface MapPoint {
  id: string;
  label: string;
  condition: Condition;
  lat: number;
  lon: number;
  muted?: boolean;
  /** Overrides the icon, for statuses that are not one of the six conditions. */
  shape?: string;
  /** A short visible name beside the marker, for places that would otherwise look identical. */
  caption?: string;
}

maplibregl.setWorkerUrl(workerUrl);

const SHAPE: Record<Condition, string> = {
  supported: "M5 12.5l4.5 4.5L19 7.5",
  barrier: "M6 6l12 12M18 6L6 18",
  unverified: "M9.5 9.5a2.6 2.6 0 015 .8c0 1.7-2.5 2-2.5 3.7M12 17.4h.01",
  conflicting: "M5 9h12l-3-3M19 15H7l3 3",
  outdated: "M12 7v5l3 2",
  unavailable: "M5 5l14 14",
};
const COLOR: Record<Condition, string> = {
  supported: "var(--s-supported-bd)", barrier: "var(--s-barrier-bd)", unverified: "var(--s-unverified-bd)",
  conflicting: "var(--s-conflicting-bd)", outdated: "var(--s-outdated-bd)", unavailable: "var(--s-unavailable-bd)",
};

function markerElement(p: MapPoint, selected: boolean, onClick: () => void): HTMLElement {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `map-marker${selected ? " selected" : ""}${p.muted ? " muted" : ""}`;
  el.tabIndex = -1; // The timeline is the keyboard path; markers are for pointer and touch.
  el.setAttribute("aria-label", `${p.label}: ${CONDITION_LABEL[p.condition]}`);
  el.style.setProperty("--mk", COLOR[p.condition]);
  el.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${p.shape ?? SHAPE[p.condition]}"/></svg>`;
  if (p.caption) {
    const cap = document.createElement("span");
    cap.className = "map-marker-cap";
    cap.textContent = p.caption;
    el.appendChild(cap);
  }
  el.addEventListener("click", onClick);
  return el;
}

const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>';

/**
 * Places stations and venues as markers. No line is drawn between them: no routing provider is
 * connected, so any line would imply a verified route that does not exist.
 */
export default function JourneyMap({ points, selectedId, onSelect, dark, onFail, zoomOnSelect = false, className = "", padding, softDark = false }: { points: MapPoint[]; selectedId: string | null; onSelect: (id: string) => void; dark: boolean; onFail: (reason: string) => void; zoomOnSelect?: boolean; className?: string; padding?: { top: number; right: number; bottom: number; left: number }; softDark?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  // True once the map has drawn what it was asked to, or after a fixed wait. Until then a quiet placeholder sits over it.
  const [settled, setSettled] = useState(false);
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const paddingRef = useRef(padding);
  paddingRef.current = padding;

  useEffect(() => {
    if (!container.current) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: container.current,
        style: `https://tiles.openfreemap.org/styles/${dark && !softDark ? "dark" : "liberty"}`,
        // Start on the places themselves when they are known, so the first tiles requested are the ones that are needed.
        ...(pointsRef.current.length > 0
          ? { bounds: pointsRef.current.reduce((b, p) => b.extend([p.lon, p.lat]), new maplibregl.LngLatBounds()), fitBoundsOptions: { padding: paddingRef.current ?? 56, maxZoom: 14 } }
          : { center: [-73.95, 40.73] as [number, number], zoom: 10 }),
        attributionControl: false,
        cooperativeGestures: true,
      });
    } catch (error) {
      onFail(error instanceof Error ? error.message : "The map could not start.");
      return;
    }
    map.addControl(new maplibregl.AttributionControl({ compact: false, customAttribution: ATTRIBUTION }));
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => setReady(true));
    map.once("idle", () => setSettled(true));
    const giveUp = window.setTimeout(() => setSettled(true), 12000);
    map.on("error", (e: { error?: { message?: string } }) => {
      const message = e.error?.message ?? "";
      if (/style|Failed to fetch|NetworkError/i.test(message) && !map.isStyleLoaded()) onFail(message || "The map style could not be loaded.");
    });
    mapRef.current = map;
    return () => {
      window.clearTimeout(giveUp);
      setSettled(false);
      markers.current.forEach((m) => m.remove());
      markers.current = [];
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
    // The style is chosen when the map is created. Changing theme remounts the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markers.current.forEach((m) => m.remove());
    markers.current = points.map((p) => new maplibregl.Marker({ element: markerElement(p, p.id === selectedId, () => onSelect(p.id)) }).setLngLat([p.lon, p.lat]).addTo(map));
    if (points.length > 0 && !(zoomOnSelect && selectedId)) {
      const b = new maplibregl.LngLatBounds();
      points.forEach((p) => b.extend([p.lon, p.lat]));
      map.fitBounds(b, { padding: padding ?? 56, maxZoom: 14, duration: 0 });
    }
  }, [points, selectedId, onSelect, ready, padding?.left, padding?.bottom]);

  useEffect(() => {
    const map = mapRef.current;
    const p = points.find((x) => x.id === selectedId);
    if (map && p) map.easeTo({ center: [p.lon, p.lat], ...(zoomOnSelect ? { zoom: Math.max(map.getZoom(), 15.5) } : {}), duration: 0 });
  }, [selectedId, points, zoomOnSelect]);

  return (
    <div className="map-wrap">
      <div ref={container} className={`map-canvas${dark && softDark ? " map-soft-dark" : ""} ${className}`.trim()} role="region" aria-label="Map of stations and venue. The same information is in the list." />
      {!settled && <div className="map-placeholder" role="status"><span>Map loading</span></div>}
    </div>
  );
}
