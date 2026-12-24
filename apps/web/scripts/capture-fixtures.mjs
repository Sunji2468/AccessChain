// Captures public MTA data and builds the saved fixtures AccessChain uses for reproducible demos and tests.
//
//   node scripts/capture-fixtures.mjs            # fetch live feeds, write public/data/fixtures/<date>/
//   node scripts/capture-fixtures.mjs --offline  # rebuild from the raw files already saved in scripts/raw/
//
// What it reads (see DATA_SOURCES.md):
//   - MTA Subway Stations (data.ny.gov 39hk-dx4f): the `ada` field per station
//   - MTA Elevator and Escalator Equipment + outage feed (api-endpoint.mta.info nyct_ene*.json)
//   - MTA static subway GTFS (rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip): routes, stop order, scheduled times
//   - Venue accessibility pages, read by hand and recorded below with the time they were read
// It never invents a value. A leg that GTFS does not contain stops the build.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { unzipSync, strFromU8 } from "fflate";

const here = path.dirname(fileURLToPath(import.meta.url));
const rawDir = path.join(here, "raw");
const offline = process.argv.includes("--offline");

const URLS = {
  stations: "https://data.ny.gov/resource/39hk-dx4f.json?$limit=2000",
  outages: "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json",
  equipment: "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene_equipments.json",
  gtfs: "https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip",
};

async function getBytes(name, url) {
  const file = path.join(rawDir, name);
  if (offline) return new Uint8Array(await readFile(file));
  const response = await fetch(url, { headers: { "user-agent": "AccessChain-fixture-capture/0.1 (https://github.com/Sunji2468/AccessChain)" } });
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  await mkdir(rawDir, { recursive: true });
  await writeFile(file, bytes);
  return bytes;
}

const capturedAt = offline && existsSync(path.join(rawDir, "capturedAt.txt")) ? (await readFile(path.join(rawDir, "capturedAt.txt"), "utf8")).trim() : new Date().toISOString();
if (!offline) {
  await mkdir(rawDir, { recursive: true });
  await writeFile(path.join(rawDir, "capturedAt.txt"), capturedAt);
}
const day = capturedAt.slice(0, 10);

const stationsBytes = await getBytes("stations.json", URLS.stations);
const outagesBytes = await getBytes("outages.json", URLS.outages);
const equipmentBytes = await getBytes("equipment.json", URLS.equipment);
const gtfsBytes = await getBytes("gtfs_subway.zip", URLS.gtfs);
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");

const stations = JSON.parse(strFromU8(stationsBytes));
const outages = JSON.parse(strFromU8(outagesBytes));
const equipment = JSON.parse(strFromU8(equipmentBytes));
const gtfs = unzipSync(gtfsBytes, { filter: (f) => ["stops.txt", "stop_times.txt", "trips.txt", "routes.txt"].includes(f.name) });

// ---------- GTFS helpers ----------
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(",");
  return { head, rows: lines.slice(1).map((l) => l.split(",")), index: Object.fromEntries(head.map((h, i) => [h, i])) };
}
const stopsCsv = parseCsv(strFromU8(gtfs["stops.txt"]));
const tripsCsv = parseCsv(strFromU8(gtfs["trips.txt"]));
const stopTimesText = strFromU8(gtfs["stop_times.txt"]);
const hasWheelchairBoarding = stopsCsv.head.includes("wheelchair_boarding");
const hasWheelchairAccessible = tripsCsv.head.includes("wheelchair_accessible");
const hasPathways = Boolean(gtfs["pathways.txt"]);
const stopName = (id) => stopsCsv.rows.find((r) => r[stopsCsv.index.stop_id] === id)?.[stopsCsv.index.stop_name];
const tripInfo = new Map(tripsCsv.rows.map((r) => [r[tripsCsv.index.trip_id], { route: r[tripsCsv.index.route_id], service: r[tripsCsv.index.service_id] }]));

/** Median scheduled in-vehicle minutes between two parent stops on a route, over weekday trips. */
function legMinutes(route, fromParent, toParent) {
  const want = new Set([`${fromParent}N`, `${fromParent}S`, `${toParent}N`, `${toParent}S`]);
  const seen = new Map();
  const lines = stopTimesText.split("\n");
  const head = lines[0].trim().split(",");
  const ix = Object.fromEntries(head.map((h, i) => [h, i]));
  for (let i = 1; i < lines.length; i += 1) {
    const f = lines[i].split(",");
    const stop = f[ix.stop_id];
    if (!want.has(stop)) continue;
    const trip = f[ix.trip_id];
    const info = tripInfo.get(trip);
    if (!info || info.route !== route || !info.service.includes("Weekday")) continue;
    const entry = seen.get(trip) ?? {};
    entry[stop.slice(0, -1)] = { t: f[ix.departure_time], seq: Number(f[ix.stop_sequence]) };
    seen.set(trip, entry);
  }
  const sec = (x) => x.split(":").reduce((a, v) => a * 60 + Number(v), 0);
  const durations = [];
  for (const e of seen.values()) {
    if (e[fromParent] && e[toParent] && e[fromParent].seq < e[toParent].seq) durations.push((sec(e[toParent].t) - sec(e[fromParent].t)) / 60);
  }
  if (durations.length === 0) throw new Error(`GTFS has no weekday ${route} trip from ${fromParent} to ${toParent}. Refusing to invent the leg.`);
  durations.sort((a, b) => a - b);
  return { minutes: Math.round(durations[Math.floor(durations.length / 2)] * 10) / 10, trips: durations.length };
}

// ---------- Sources ----------
const SOURCES = [
  { id: "mta-stations", name: "MTA Subway Stations (data.ny.gov)", url: "https://data.ny.gov/Transportation/MTA-Subway-Stations/39hk-dx4f", authority: "official", attribution: "Data from the Metropolitan Transportation Authority via data.ny.gov. Not an MTA product and not endorsed by the MTA." },
  { id: "mta-equipment", name: "MTA elevator and escalator outage feed", url: "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json", authority: "official", attribution: "Data obtained from an MTA server. Not endorsed by the MTA." },
  { id: "mta-equipment-inventory", name: "MTA elevator and escalator equipment inventory", url: "https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene_equipments.json", authority: "official", attribution: "Data obtained from an MTA server. Not endorsed by the MTA." },
  { id: "mta-gtfs", name: "MTA subway static GTFS", url: "https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip", authority: "official", attribution: "Data obtained from an MTA server. Not endorsed by the MTA." },
  { id: "venue-queens-museum", name: "Queens Museum: Accessibility", url: "https://queensmuseum.org/visit/accessibility", authority: "official" },
  { id: "venue-amnh", name: "American Museum of Natural History: Accessibility", url: "https://www.amnh.org/plan-your-visit/accessibility", authority: "official" },
  { id: "venue-bbg", name: "Brooklyn Botanic Garden: Accessibility", url: "https://www.bbg.org/visit/accessibility", authority: "official" },
  { id: "amnh-map", name: "AMNH museum map (PDF)", url: "https://www.amnh.org/content/download/385996/5752508/file/english-map.pdf", authority: "official" },
  { id: "amnh-visit", name: "AMNH Visitor Information (PDF)", url: "https://www.amnh.org/content/download/431834/6241965/file/visitor-information-english.pdf", authority: "official" },
  { id: "amnh-plan", name: "AMNH: Plan your visit", url: "https://www.amnh.org/plan-your-visit", authority: "official" },
  { id: "osm-entrances", name: "OpenStreetMap entrance nodes (Overpass API)", url: "https://www.openstreetmap.org/copyright", authority: "derived", license: "ODbL 1.0", attribution: "© OpenStreetMap contributors" },
  { id: "osm", name: "OpenStreetMap contributors (Nominatim)", url: "https://www.openstreetmap.org/copyright", authority: "derived", license: "ODbL 1.0", attribution: "© OpenStreetMap contributors" },
];

// Venue pages were read by hand at these times. Excerpts are short quotations or close paraphrases.
const VENUE_READ_AT = {
  "venue-queens-museum": "2026-12-24T17:58:00.000Z", "venue-amnh": "2026-12-24T17:57:00.000Z", "venue-bbg": "2026-12-24T17:59:00.000Z",
  // The AMNH documents below were read as search-result excerpts of the official files. The venue page itself returned HTTP 403.
  "amnh-map": "2026-12-24T18:05:00.000Z", "amnh-visit": "2026-12-24T18:05:00.000Z", "amnh-plan": "2026-12-24T18:05:00.000Z",
  "osm-entrances": "2026-12-24T18:08:00.000Z",
};

const VENUES = {
  "queens-museum": { label: "Queens Museum", source: "venue-queens-museum", coordinates: { lat: 40.745869, lon: -73.846741 } },
  amnh: { label: "American Museum of Natural History", source: "venue-amnh", coordinates: { lat: 40.781101, lon: -73.974236 } },
  "brooklyn-botanic-garden": { label: "Brooklyn Botanic Garden", source: "venue-bbg", coordinates: { lat: 40.667662, lon: -73.963626 } },
};

// ---------- Station + equipment lookups ----------
const stationByStop = new Map(stations.map((s) => [s.gtfs_stop_id, s]));
const outageByEquipment = new Map(outages.map((o) => [o.equipment, o]));
const invByNo = new Map(equipment.map((e) => [e.equipmentno, e]));

let counter = 0;
const oid = (journeyId, segmentId) => `${journeyId}.${segmentId}.${++counter}`;

function obs(journeyId, segmentId, base) {
  return { id: oid(journeyId, segmentId), segmentId, retrievedAt: capturedAt, provenance: "saved", ...base };
}

function adaObservation(j, segmentId, stopId, role) {
  const s = stationByStop.get(stopId);
  if (!s) throw new Error(`Station ${stopId} not found in the MTA stations dataset`);
  const where = `${s.stop_name} (${s.daytime_routes}) ${role}`;
  const common = { requirement: "step_free", evidenceKind: "static_facility", sourceId: "mta-stations", excerpt: `ada=${s.ada}${s.ada_notes && s.ada_notes !== "NaN" ? `; ada_notes=${s.ada_notes}` : ""}`, basis: "positive_statement" };
  if (s.ada === "1") return obs(j, segmentId, { ...common, finding: "supported", claim: `MTA lists ${where} as fully ADA accessible.` });
  if (s.ada === "0") return obs(j, segmentId, { ...common, finding: "barrier", claim: `MTA lists ${where} as not ADA accessible.` });
  return obs(j, segmentId, { ...common, finding: "barrier", claim: `MTA lists ${where} as only partially accessible${s.ada_notes && s.ada_notes !== "NaN" ? ` (${s.ada_notes})` : ""}.` });
}

/** Equipment on the path. A listed outage on a non-redundant elevator is a barrier. No listing is not proof the elevator works. */
function equipmentObservations(j, segmentId, ids) {
  if (!ids?.length) return [];
  const out = [];
  const listing = [];
  let blocked = null;
  for (const id of ids) {
    const inv = invByNo.get(id);
    if (!inv) throw new Error(`Equipment ${id} not found in the MTA equipment inventory`);
    const o = outageByEquipment.get(id);
    if (o && o.isupcomingoutage === "N") {
      const detail = `${id} (${inv.serving}) is out of service since ${o.outagedate}${o.estimatedreturntoservice ? `, estimated return ${o.estimatedreturntoservice}` : ""}. Reason listed: ${o.reason}.`;
      if (inv.redundant === 0) {
        blocked = { id, detail, alt: inv.alternativeroute };
      } else {
        listing.push(`${detail} The inventory lists an adjacent elevator as an alternative.`);
      }
    } else if (o) {
      listing.push(`${id} has an outage scheduled to begin ${o.outagedate}.`);
    }
  }
  const base = { requirement: "step_free", evidenceKind: "equipment_status", sourceId: "mta-equipment" };
  if (blocked) {
    out.push(obs(j, segmentId, { ...base, finding: "barrier", basis: "positive_statement", claim: blocked.detail, excerpt: `outagedate=${outageByEquipment.get(blocked.id).outagedate}; isupcomingoutage=N` }));
  } else {
    out.push(obs(j, segmentId, { ...base, finding: "unknown", basis: "absence_of_report", claim: `No current outage was listed for ${ids.join(", ")} at capture. The feed lists outages only, so this is not confirmation that the equipment works.${listing.length ? ` ${listing.join(" ")}` : ""}`, excerpt: `Checked ${outages.length} listed outages.` }));
  }
  return out;
}

function gtfsUnavailable(j, segmentId, requirement, field) {
  return obs(j, segmentId, {
    requirement, finding: "source_unavailable", basis: "failure", evidenceKind: "schedule_attribute", sourceId: "mta-gtfs", provenance: "unavailable",
    claim: `MTA subway GTFS does not publish ${field}, so it cannot say whether this part is accessible.`,
    failureReason: `${field} is not a column in the subway feed (checked ${field === "wheelchair_boarding" ? "stops.txt" : "trips.txt"} in gtfs_subway.zip).`,
  });
}

// ---------- Entrance-level data ----------
// Coordinates come only from OpenStreetMap nodes a source tags as a named or "main" entrance.
// Other OSM entrance nodes are kept as unnamed, undocumented candidates and never matched to a documented entrance.
const OSM_CENTERS = { amnh: [40.7811, -73.9742], "brooklyn-botanic-garden": [40.6677, -73.9636], "queens-museum": [40.7459, -73.8467] };
async function overpass(venue) {
  const [lat, lon] = OSM_CENTERS[venue];
  const file = path.join(rawDir, `osm-${venue}.json`);
  if (offline) return JSON.parse(await readFile(file, "utf8"));
  const query = `[out:json][timeout:30];node(around:260,${lat},${lon})[entrance];out tags center;`;
  const response = await fetch(`https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`, { headers: { "user-agent": "AccessChain-fixture-capture/0.1" } });
  if (!response.ok) throw new Error(`Overpass answered HTTP ${response.status} for ${venue}`);
  const data = await response.json();
  await writeFile(file, JSON.stringify(data));
  return data;
}
const osmNodes = {};
for (const venue of Object.keys(OSM_CENTERS)) osmNodes[venue] = (await overpass(venue)).elements ?? [];
const osmNode = (venue, id) => osmNodes[venue].find((n) => n.id === id);
const osmLoc = (venue, id) => {
  const n = osmNode(venue, id);
  if (!n) throw new Error(`OSM node ${id} not found near ${venue}`);
  return { lat: n.lat, lon: n.lon, basis: "osm", sourceId: "osm-entrances" };
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
let efn = 0;
/** One fact in the AccessChain Entrance Record format. Every fact carries its source and read time. */
const ef = (venue, entranceId, feature, base) => ({
  id: `e.${venue}.${entranceId}.${++efn}`, entranceId, feature, scope: "entrance", origin: "documented", provenance: "saved",
  retrievedAt: VENUE_READ_AT[base.sourceId] ?? capturedAt, ...base,
});
const MAP_EXCEPT = "All Museum entrances and exits are wheelchair accessible, except the Central Park West (Floor 2) and Subway (Lower Level) entrances and exits.";
const USE_HOURS = "Before 10 am or after 5 pm, use entrances at Central Park West and 81st Street/Rose Center.";
void USE_HOURS;
const amnhWindows = [{ days: ALL_DAYS, from: "00:00", to: "10:00" }, { days: ALL_DAYS, from: "17:00", to: "24:00" }];
const centerOf = (venue) => ({ lat: VENUES[venue].coordinates.lat, lon: VENUES[venue].coordinates.lon, sourceId: "osm" });

const RECORD_DEFS = {
  amnh: {
    label: "American Museum of Natural History",
    entrances: [
      { id: "cpw", venueId: "amnh", name: "Central Park West entrance (Floor 2)", kind: "main", levelOrFloor: "Floor 2", description: "The grand entrance on the Central Park West side. OpenStreetMap tags the located node as the main entrance.", location: osmLoc("amnh", 3269834163), openingWindows: amnhWindows, hoursCoverage: "partial", hoursSourceId: "amnh-plan", hoursRetrievedAt: VENUE_READ_AT["amnh-plan"] },
      { id: "rose", venueId: "amnh", name: "81st Street / Rose Center entrance", kind: "secondary", description: "The museum names this entrance for use before 10 am and after 5 pm. No source gives its coordinates.", openingWindows: amnhWindows, hoursCoverage: "partial", hoursSourceId: "amnh-plan", hoursRetrievedAt: VENUE_READ_AT["amnh-plan"] },
      { id: "subway", venueId: "amnh", name: "Subway entrance (Lower Level)", kind: "transit", levelOrFloor: "Lower Level", description: "The museum's connection to the 81 St-Museum of Natural History subway station.", connections: { transit: ["81 St-Museum of Natural History (B, C)"] } },
    ],
    facts: [
      ef("amnh", "cpw", "step_free", { finding: "barrier", sourceId: "amnh-map", claim: "The museum's map lists the Central Park West (Floor 2) entrance as an exception to its wheelchair-accessible entrances.", excerpt: MAP_EXCEPT }),
      ef("amnh", "subway", "step_free", { finding: "barrier", sourceId: "amnh-map", claim: "The museum's map lists the Subway (Lower Level) entrance as an exception to its wheelchair-accessible entrances.", excerpt: MAP_EXCEPT }),
      ef("amnh", "rose", "step_free", { finding: "supported", sourceId: "amnh-map", claim: "The museum's map says all entrances are wheelchair accessible except two. The 81st Street / Rose Center entrance is not one of the two. The map does not describe this entrance itself.", excerpt: MAP_EXCEPT }),
    ],
    notes: ["Source files were read as search-result excerpts of the official AMNH PDFs. The museum's accessibility page itself returned HTTP 403.", "The museum documents the 81st Street / Rose Center entrance for use before 10 am and after 5 pm. Hours at other times are not documented in the sources read."],
  },
  "brooklyn-botanic-garden": {
    label: "Brooklyn Botanic Garden",
    entrances: [
      { id: "washington", venueId: "brooklyn-botanic-garden", name: "Washington Avenue entrance", kind: "main", description: "Named in OpenStreetMap with entrance=main. The garden's page lists parking at the 990 Washington Avenue entrance.", location: osmLoc("brooklyn-botanic-garden", 5648727859) },
      { id: "flatbush", venueId: "brooklyn-botanic-garden", name: "Flatbush Avenue entrance", kind: "secondary", description: "Named on the garden's page as the site of an accessible single-user restroom. No source gives its coordinates." },
      { id: "admin", venueId: "brooklyn-botanic-garden", name: "Administration Building, 1000 Washington Avenue", kind: "other", description: "The garden says wheelchair users should leave through this building after hours. It does not describe it as a public entrance." },
    ],
    facts: [
      ef("brooklyn-botanic-garden", "washington", "step_free", { finding: "supported", sourceId: "venue-bbg", claim: "The garden says visitors using wheelchairs can enter by any public entrance when it is open.", excerpt: "Visitors using wheelchairs can enter the Garden using any of the public entrances when the Garden is open." }),
      ef("brooklyn-botanic-garden", "washington", "step_free", { finding: "supported", sourceId: "osm-entrances", retrievedAt: VENUE_READ_AT["osm-entrances"], claim: "OpenStreetMap contributors tag this entrance wheelchair=yes.", excerpt: "wheelchair=yes" }),
      ef("brooklyn-botanic-garden", "flatbush", "step_free", { finding: "supported", sourceId: "venue-bbg", claim: "The garden says visitors using wheelchairs can enter by any public entrance when it is open. It names the Flatbush Avenue entrance only for a restroom.", excerpt: "Visitors using wheelchairs can enter the Garden using any of the public entrances when the Garden is open." }),
      ef("brooklyn-botanic-garden", "admin", "approach", { finding: "unknown", sourceId: "venue-bbg", claim: "The garden names this building as an after-hours exit for wheelchair users. It does not say whether visitors can enter here." }),
    ],
    notes: ["The garden's page gives no opening hours, so hours are undocumented here.", "The page warns that some garden paths may be narrow, rough, uneven or steep."],
  },
  "queens-museum": {
    label: "Queens Museum",
    entrances: [
      { id: "unspecified", venueId: "queens-museum", name: "Museum entrance (not described by the museum)", kind: "main", description: "The museum's accessibility page describes the building as a whole and names no entrance." },
    ],
    facts: [
      ef("queens-museum", "unspecified", "step_free", { finding: "supported", scope: "building", sourceId: "venue-queens-museum", claim: "The Queens Museum says it is accessible to wheelchair and mobility-device users. The statement names no entrance.", excerpt: "The Museum is accessible to wheelchair and mobility-device users." }),
    ],
    notes: ["The page also says the museum is actively researching ways to improve its physical accessibility."],
  },
};

const ENTRANCES = Object.fromEntries(
  Object.entries(RECORD_DEFS).map(([venue, def]) => {
    const used = new Set([...def.facts.map((f) => f.sourceId), ...def.entrances.flatMap((e) => [e.hoursSourceId, e.location?.sourceId].filter(Boolean)), "osm"]);
    return [venue, {
      record: {
        schemaVersion: "0.1", id: `accesschain.nyc.${venue}`, venue: { id: venue, label: def.label, city: "New York City", center: centerOf(venue) },
        entrances: def.entrances, facts: def.facts, sources: SOURCES.filter((src) => used.has(src.id)),
        generatedAt: new Date(Math.max(Date.parse(capturedAt), ...Object.values(VENUE_READ_AT).map((t) => Date.parse(t)))).toISOString(),
        notes: def.notes,
      },
      osmCandidates: osmNodes[venue].filter((n) => n.tags?.entrance && !def.entrances.some((e) => e.location && e.location.lat === n.lat && e.location.lon === n.lon)).map((n) => ({ id: n.id, lat: n.lat, lon: n.lon, tags: n.tags })),
    }];
  }),
);

// ---------- Journey definitions ----------
// Each leg is checked against GTFS. Transfers and walking carry no invented distance.
const DEFS = [
  {
    id: "jh-queens-museum", label: "Jackson Heights to Queens Museum", originId: "jackson-heights-queens", destinationId: "queens-museum", venue: "queens-museum",
    stops: [
      { key: "o", gtfs: "710", entry: ["EL420"], exit: [] },
      { key: "d", gtfs: "702", entry: [], exit: [] },
    ],
    legs: [{ route: "7", from: "o", to: "d" }],
    venueClaims: [{ requirement: "step_free", finding: "supported", scope: "building", claim: "The Queens Museum says it is accessible to wheelchair and mobility-device users.", excerpt: "The Museum is accessible to wheelchair and mobility-device users." }],
    venueNote: "The statement is general. It does not describe a specific entrance, and the page also says the museum is researching ways to improve physical accessibility.",
  },
  {
    id: "jh-queens-museum-via-flushing", label: "Via Flushing-Main St", originId: "jackson-heights-queens", destinationId: "queens-museum", venue: "queens-museum", alternativeOf: "jh-queens-museum",
    stops: [
      { key: "o", gtfs: "710", entry: ["EL420"], exit: [] },
      { key: "d", gtfs: "701", entry: [], exit: ["EL414"] },
    ],
    legs: [{ route: "7", from: "o", to: "d" }],
    onwardGap: "This option ends at an accessible station. No route from Flushing-Main St to the Queens Museum is recorded, so that part is not assessed.",
    venueClaims: [{ requirement: "step_free", finding: "supported", scope: "building", claim: "The Queens Museum says it is accessible to wheelchair and mobility-device users.", excerpt: "The Museum is accessible to wheelchair and mobility-device users." }],
  },
  {
    id: "pp-brooklyn-botanic", label: "Prospect Park area to Brooklyn Botanic Garden", originId: "prospect-park-brooklyn", destinationId: "brooklyn-botanic-garden", venue: "brooklyn-botanic-garden",
    stops: [
      { key: "o", gtfs: "D26", entry: ["EL382"], exit: [] },
      { key: "t1", gtfs: "D24", entry: [], exit: [], transferEquipment: ["EL307", "EL304"], transferTo: "235" },
      { key: "d", gtfs: "238", entry: [], exit: [] },
    ],
    legs: [{ route: "Q", from: "o", toParent: "D24" }, { route: "2", fromParent: "235", to: "d" }],
    transferAt: "Atlantic Av-Barclays Ctr",
    venueClaims: [
      { requirement: "step_free", finding: "supported", claim: "Brooklyn Botanic Garden says visitors using wheelchairs can enter by any public entrance when the Garden is open.", excerpt: "Visitors using wheelchairs can enter the Garden using any of the public entrances when the Garden is open." },
      { requirement: "accessible_restroom", finding: "supported", claim: "Brooklyn Botanic Garden lists family-accessible single-user restrooms next to Yellow Magnolia Café and at the Flatbush Avenue entrance.", excerpt: "Family accessible, single-user restrooms are located adjacent to Yellow Magnolia Café and at the Flatbush Avenue entrance", facilities: true },
      { requirement: "rest_opportunity", finding: "unknown", basis: "absence_of_report", claim: "The page does not describe seating or rest areas, so rest opportunities are not documented.", facilities: true },
    ],
    stationClaim: { stop: "238", text: "Brooklyn Botanic Garden says the nearby Prospect Park and Eastern Parkway/Brooklyn Museum stations have elevators.", excerpt: "The nearby Prospect Park and Eastern Parkway/Brooklyn Museum MTA stations have elevators." },
    venueNote: "The page also warns that some garden paths may be narrow, rough, uneven or steep.",
  },
  {
    id: "inwood-amnh", label: "Inwood to American Museum of Natural History", originId: "inwood-manhattan", destinationId: "amnh", venue: "amnh",
    stops: [
      { key: "o", gtfs: "A02", entry: ["EL148", "EL149"], exit: [] },
      { key: "t1", gtfs: "A09", entry: [], exit: [], transferEquipment: ["EL141", "EL140"], transferTo: "A09" },
      { key: "d", gtfs: "A21", entry: [], exit: [] },
    ],
    legs: [{ route: "A", from: "o", toParent: "A09" }, { route: "C", fromParent: "A09", to: "d" }],
    transferAt: "168 St",
    venueUnavailable: "The page returned HTTP 403 Forbidden to an automated request, so its accessibility statements could not be read.",
    stationClaim: { source: "amnh-visit", finding: "barrier", text: "The Museum says the 81st Street subway station is not wheelchair accessible.", excerpt: "The 81st Street subway station is not wheelchair accessible.", note: "The Museum names the 72nd Street station (1, 2, 3 trains) with a connection on the northbound M7 on Amsterdam Avenue as the closest accessible station. That route is not assessed here." },
  },
  {
    id: "inwood-amnh-via-181", label: "Bus to 181 St, then the same route", originId: "inwood-manhattan", destinationId: "amnh", venue: "amnh", alternativeOf: "inwood-amnh",
    mtaAlternative: { equipment: "EL148", text: "Take a downtown Bx7 bus to W 185 St and Broadway. Then proceed west on 184 St to Overlook Terrace for 181 St A station." },
    stops: [
      { key: "o", gtfs: "A06", entry: ["EL119", "EL518"], exit: [] },
      { key: "t1", gtfs: "A09", entry: [], exit: [], transferEquipment: ["EL141", "EL140"], transferTo: "A09" },
      { key: "d", gtfs: "A21", entry: [], exit: [] },
    ],
    legs: [{ route: "A", from: "o", toParent: "A09" }, { route: "C", fromParent: "A09", to: "d" }],
    transferAt: "168 St",
    venueUnavailable: "The page returned HTTP 403 Forbidden to an automated request, so its accessibility statements could not be read.",
    stationClaim: { source: "amnh-visit", finding: "barrier", text: "The Museum says the 81st Street subway station is not wheelchair accessible.", excerpt: "The 81st Street subway station is not wheelchair accessible." },
  },
];

function stationLabel(stopId) {
  const s = stationByStop.get(stopId);
  return s ? s.stop_name : stopName(stopId) ?? stopId;
}
function coords(stopId) {
  const s = stationByStop.get(stopId);
  return s ? { lat: Number(s.gtfs_latitude), lon: Number(s.gtfs_longitude) } : undefined;
}
function parentOf(def, ref) {
  return def.stops.find((s) => s.key === ref)?.gtfs;
}

function build(def) {
  counter = 0;
  const j = def.id;
  const segments = [];
  const observations = [];
  const meta = {};
  const add = (seg, m = {}) => {
    segments.push({ essential: true, direction: "outbound", ...seg });
    meta[seg.id] = m;
  };
  const venue = VENUES[def.venue];
  const origin = def.stops[0];
  const dest = def.stops[def.stops.length - 1];
  const equipText = (ids) => ids.map((id) => ({ no: id, serving: invByNo.get(id)?.serving, redundant: invByNo.get(id)?.redundant === 1 }));
  const entryEquip = origin.entry;

  if (def.mtaAlternative) {
    // The MTA's own alternative route text for an out-of-service elevator. It describes a route, not accessibility.
    const inv = invByNo.get(def.mtaAlternative.equipment);
    add({ id: "dep", kind: "departure", label: "Leave home" });
    add({ id: "bus", kind: "ride", label: "Bx7 bus toward 185 St and Broadway" }, { note: "Route text published by the MTA for this elevator outage. Bus accessibility and times are not in the data used here." });
    observations.push(obs(j, "bus", { requirement: "wheelchair_vehicle", finding: "source_unavailable", basis: "failure", evidenceKind: "schedule_attribute", sourceId: "mta-equipment-inventory", provenance: "unavailable", claim: "No bus accessibility or schedule data is loaded in this version.", failureReason: "Bus feeds are not part of this build." }));
    add({ id: "walk-to-181", kind: "walk", label: "Walk along 184 St to the 181 St A station (Overlook Terrace)" }, { note: `MTA text: ${def.mtaAlternative.text}` });
    observations.push(obs(j, "walk-to-181", { requirement: "step_free", finding: "unknown", basis: "absence_of_report", evidenceKind: "static_facility", sourceId: "mta-equipment-inventory", claim: "The MTA describes this walking route but gives no distance or step-free detail for it.", excerpt: inv?.alternativeroute?.slice(0, 200) }));
  } else {
    add({ id: "dep", kind: "departure", label: "Leave home" });
  }

  const addStation = (segId, kind, label, stop, role, equip, extra = {}) => {
    add({ id: segId, kind, label, coordinates: coords(stop), ...(equip.length ? { requiredEvidence: ["equipment_status"] } : {}), ...extra }, { stopId: stop, station: stationLabel(stop), equipment: equipText(equip) });
    observations.push(adaObservation(j, segId, stop, role));
    observations.push(...equipmentObservations(j, segId, equip));
  };
  const boardRide = (idx, stop, routeLabel, minutes) => {
    add({ id: `board${idx}`, kind: "boarding", label: `Board the ${routeLabel} at ${stationLabel(stop)}`, coordinates: coords(stop) }, { stopId: stop });
    observations.push(gtfsUnavailable(j, `board${idx}`, "step_free", "wheelchair_boarding"));
    add({ id: `ride${idx}`, kind: "ride", label: `Ride the ${routeLabel} toward ${minutes.toLabel}` }, { scheduledMinutes: minutes.minutes, scheduledTrips: minutes.trips, scheduledMethod: "Median scheduled in-vehicle minutes between the two stops, MTA static GTFS weekday trips. Excludes walking, waiting and transfers." });
    observations.push(gtfsUnavailable(j, `ride${idx}`, "wheelchair_vehicle", "wheelchair_accessible"));
  };

  addStation("entry", "station_entry", `Enter ${stationLabel(origin.gtfs)}`, origin.gtfs, "station entrance", entryEquip);

  const resolve = (ref) => (ref.startsWith?.("o") || ref === "t1" || ref === "d" ? parentOf(def, ref) : ref);
  def.legs.forEach((leg, i) => {
    const from = leg.fromParent ?? parentOf(def, leg.from);
    const to = leg.toParent ?? parentOf(def, leg.to);
    const m = legMinutes(leg.route, from, to);
    if (i > 0) {
      const t = def.stops.find((s) => s.key === "t1");
      addStation("transfer", "transfer", `Transfer at ${def.transferAt}`, t.gtfs, "transfer", t.transferEquipment ?? []);
    }
    boardRide(i, from, `${leg.route} train`, { ...m, toLabel: stationLabel(to) });
  });

  addStation("exit", "station_exit", `Exit at ${stationLabel(dest.gtfs)}`, dest.gtfs, "exit", dest.exit);
  if (def.stationClaim) {
    const c = def.stationClaim;
    observations.push(obs(j, "exit", { requirement: "step_free", finding: c.finding ?? "supported", basis: "positive_statement", evidenceKind: "venue_statement", sourceId: c.source ?? "venue-bbg", claim: c.text, excerpt: c.excerpt, retrievedAt: VENUE_READ_AT[c.source ?? "venue-bbg"] }));
    if (c.note) meta.exit = { ...meta.exit, note: c.note };
  }

  add({ id: "walk", kind: "walk", label: `Walk from the station to ${venue.label}` }, { note: "No walking route or distance is recorded because no routing provider is connected." });
  add({ id: "dest", kind: "destination_entrance", label: `${venue.label} entrance`, coordinates: venue.coordinates }, { venue: def.venue, note: def.venueNote });
  add({ id: "facilities", kind: "destination_facilities", label: `${venue.label} facilities`, coordinates: venue.coordinates }, {});

  const vsrc = venue.source;
  if (def.venueUnavailable) {
    for (const req of ["step_free"]) {
      observations.push(obs(j, "dest", { requirement: req, finding: "source_unavailable", basis: "failure", evidenceKind: "venue_statement", sourceId: vsrc, provenance: "unavailable", retrievedAt: VENUE_READ_AT[vsrc], claim: `${venue.label}'s accessibility page could not be read.`, failureReason: def.venueUnavailable }));
    }
  } else {
    for (const c of def.venueClaims ?? []) {
      observations.push(obs(j, c.facilities ? "facilities" : "dest", { requirement: c.requirement, finding: c.finding, basis: c.basis ?? "positive_statement", evidenceKind: "venue_statement", sourceId: vsrc, retrievedAt: VENUE_READ_AT[vsrc], claim: c.claim, excerpt: c.excerpt, ...(c.scope ? { scope: c.scope } : {}) }));
    }
  }
  if (def.onwardGap) meta.walk = { note: def.onwardGap };

  // Return trip: the same stations, equipment and gaps, in reverse order. Evidence is copied, not assumed.
  const returnSegs = [];
  const copyObs = (fromSeg, toSeg) => observations.filter((o) => o.segmentId === fromSeg).forEach((o) => observations.push({ ...o, id: `${o.id}r`, segmentId: toSeg }));
  const mirror = (fromSeg, toSeg, patch) => {
    const src = segments.find((s) => s.id === fromSeg);
    returnSegs.push({ ...src, ...patch, id: toSeg, direction: "return" });
    meta[toSeg] = { ...meta[fromSeg], returnOf: fromSeg };
    copyObs(fromSeg, toSeg);
  };
  const names = segments.map((s) => s.id);
  mirror("walk", "r-walk", { label: `Walk from ${venue.label} to the station` });
  mirror("exit", "r-entry", { kind: "station_entry", label: `Enter ${stationLabel(dest.gtfs)}` });
  const rideIdx = names.filter((n) => /^ride\d$/.test(n)).map((n) => Number(n.slice(4))).reverse();
  rideIdx.forEach((i, k) => {
    mirror(`board${i}`, `r-board${i}`, { label: segments.find((s) => s.id === `board${i}`).label.replace(/^Board the (.*) at .*/, "Board the return $1") });
    mirror(`ride${i}`, `r-ride${i}`, { label: `Ride back` });
    if (k < rideIdx.length - 1) mirror("transfer", "r-transfer", { label: `Transfer at ${def.transferAt}` });
  });
  mirror("entry", "r-exit", { kind: "station_exit", label: `Exit at ${stationLabel(origin.gtfs)}` });
  segments.push(...returnSegs);

  const used = new Set(observations.map((o) => o.sourceId));
  return {
    id: j, label: def.label, originId: def.originId, destinationId: def.destinationId, alternativeOf: def.alternativeOf ?? null,
    journey: { id: j, label: def.label, city: "nyc", segments, returnRequested: false, transfers: def.legs.length - 1 },
    observations, segmentMeta: meta, sourceIds: [...used, ...(def.alternativeOf ? [] : [])], notes: [def.onwardGap, def.venueNote].filter(Boolean),
  };
}

const journeys = DEFS.map(build);
const usedSources = new Set([...journeys.flatMap((x) => x.observations.map((o) => o.sourceId)), ...Object.values(ENTRANCES).flatMap((v) => v.record.sources.map((x) => x.id))]);
usedSources.add("osm");
// The snapshot is as of the last input read, so every observation is dated at or before it.
const snapshotAt = new Date(Math.max(Date.parse(capturedAt), ...Object.values(VENUE_READ_AT).map((t) => Date.parse(t)))).toISOString();
const bundle = {
  schema: "accesschain.fixtures/0",
  city: "nyc",
  capturedAt: snapshotAt,
  feedsCapturedAt: capturedAt,
  provenance: "saved",
  sources: SOURCES.filter((s) => usedSources.has(s.id)),
  gtfsFacts: { hasWheelchairBoarding: hasWheelchairBoarding, hasWheelchairAccessible: hasWheelchairAccessible, hasPathways },
  journeys,
};
const outDir = path.join(here, "../public/data/fixtures", day);
await mkdir(outDir, { recursive: true });
await writeFile(path.join(outDir, "bundle.json"), `${JSON.stringify(bundle, null, 1)}\n`);
const entrancesBundle = { schema: "accesschain.entrances/0", capturedAt: snapshotAt, venues: ENTRANCES };
// Each venue's record is also published on its own, in the open entrance record format, for other agents and sites.
const recordsDir = path.join(here, "../public/data/entrances");
await mkdir(recordsDir, { recursive: true });
for (const [venue, v] of Object.entries(ENTRANCES)) await writeFile(path.join(recordsDir, `${venue}.entrance-record.json`), `${JSON.stringify(v.record, null, 2)}\n`);
await writeFile(path.join(recordsDir, "index.json"), `${JSON.stringify({ schema: "accesschain.entrance-record-index/0", schemaVersion: "0.1", note: "AccessChain Entrance Record is an open-source proposal, not an adopted standard.", generatedAt: snapshotAt, records: Object.entries(ENTRANCES).map(([venue, v]) => ({ venue, label: v.record.venue.label, url: `${venue}.entrance-record.json`, entrances: v.record.entrances.length, provenance: "saved" })) }, null, 2)}\n`);
await writeFile(path.join(outDir, "entrances.json"), `${JSON.stringify(entrancesBundle, null, 1)}\n`);
await writeFile(path.join(outDir, "capture.json"), `${JSON.stringify({
  schema: "accesschain.capture/0", capturedAt: snapshotAt, feedsCapturedAt: capturedAt, script: "apps/web/scripts/capture-fixtures.mjs",
  inputs: [
    { id: "mta-stations", url: URLS.stations, bytes: stationsBytes.length, sha256: sha(stationsBytes), records: stations.length },
    { id: "mta-equipment", url: URLS.outages, bytes: outagesBytes.length, sha256: sha(outagesBytes), records: outages.length },
    { id: "mta-equipment-inventory", url: URLS.equipment, bytes: equipmentBytes.length, sha256: sha(equipmentBytes), records: equipment.length },
    { id: "mta-gtfs", url: URLS.gtfs, bytes: gtfsBytes.length, sha256: sha(gtfsBytes), hasWheelchairBoarding, hasWheelchairAccessible, hasPathways },
  ],
  manualReads: Object.entries(VENUE_READ_AT).map(([id, at]) => ({ id, readAt: at, method: "Page read by hand; failed requests are recorded as unavailable observations." })),
  coordinates: "Venue coordinates from OpenStreetMap Nominatim (ODbL) on the capture date. Station coordinates from the MTA stations dataset.",
}, null, 1)}\n`);
await writeFile(path.join(here, "../public/data/fixtures/latest.json"), `${JSON.stringify({ path: `${day}/bundle.json`, capturedAt: snapshotAt })}\n`);
console.log(`wrote ${journeys.length} journeys, ${journeys.reduce((n, x) => n + x.observations.length, 0)} observations to ${path.relative(process.cwd(), outDir)}`);
