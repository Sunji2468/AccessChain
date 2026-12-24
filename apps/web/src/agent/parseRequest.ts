import type { RequirementKind } from "@accesschain/core";

/**
 * Fixed-rule reader for simple trip descriptions. It powers the labeled demonstration planner,
 * which stands in for a language model. It only recognizes the supported places, simple clock
 * times and a handful of requirement phrases, and reports what it could not read.
 */
export interface ParsedLocation {
  id: string;
  label: string;
  role: "start" | "destination";
  aliases: string[];
}
export interface ParsedRequirement {
  kind: RequirementKind;
  level: "essential" | "preference";
  maxMeters?: number;
}
export interface ParsedRequest {
  originId?: string;
  destinationId?: string;
  departTime?: string;
  returnTime?: string;
  requirements: ParsedRequirement[];
  notes: string[];
}

const PREFERENCE_WORDS = /\b(prefer|ideally|nice to have|if possible|would like|would be nice|bonus)\b/;
const RETURN_SPLIT = /\b(return(?:ing)?|coming back|come back|back home|head back|get back|leave (?:there|the museum|the zoo|the garden))\b/;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Reads one clock time. Returns undefined rather than guessing am or pm for 1 to 6. */
function readTime(segment: string, isReturn: boolean): { time?: string; ambiguous?: string } {
  const pattern = /(?:\bat\b|\baround\b|\bby\b|\bafter\b|@)?\s*\b(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?(?![\d])/g;
  for (const match of segment.matchAll(pattern)) {
    const [whole, h, m, suffix] = match;
    if (!whole) continue;
    const hasCue = /\b(at|around|by|after)\b|@/.test(whole) || !!m || !!suffix;
    if (!hasCue) continue;
    let hour = Number(h);
    const minute = m ? Number(m) : 0;
    if (hour > 24 || minute > 59) continue;
    if (suffix) {
      const pm = suffix.startsWith("p");
      if (hour === 12) hour = pm ? 12 : 0;
      else if (pm) hour += 12;
    } else if (!m || hour <= 12) {
      if (hour >= 7 && hour <= 11) {
        /* morning by convention */
      } else if (hour === 12) {
        /* noon */
      } else if (hour >= 1 && hour <= 6) {
        if (isReturn) hour += 12;
        else return { ambiguous: whole.trim() };
      }
    }
    if (hour === 24) hour = 0;
    return { time: `${pad(hour)}:${pad(minute)}` };
  }
  return {};
}

function feetToMeters(feet: number): number {
  return Math.round(feet * 0.3048);
}

export function parseRequest(text: string, locations: ParsedLocation[]): ParsedRequest {
  const lower = text.toLowerCase();
  const result: ParsedRequest = { requirements: [], notes: [] };

  // Places. The earliest mention of each role wins; longer aliases are tried first.
  for (const role of ["start", "destination"] as const) {
    let best: { index: number; id: string } | undefined;
    for (const loc of locations.filter((l) => l.role === role)) {
      const names = [loc.label.toLowerCase(), ...loc.aliases.map((a) => a.toLowerCase())].sort((a, b) => b.length - a.length);
      for (const name of names) {
        const index = lower.indexOf(name);
        if (index >= 0 && (!best || index < best.index)) best = { index, id: loc.id };
      }
    }
    if (best) {
      if (role === "start") result.originId = best.id;
      else result.destinationId = best.id;
    }
  }

  // Times.
  const parts = lower.split(RETURN_SPLIT);
  const departPart = parts[0] ?? "";
  const returnPart = parts.slice(2).join(" ");
  const depart = readTime(departPart, false);
  if (depart.time) result.departTime = depart.time;
  else if (depart.ambiguous) result.notes.push(`I could not tell whether "${depart.ambiguous}" is morning or afternoon, so I left the departure time empty.`);
  if (returnPart) {
    const back = readTime(returnPart, true);
    if (back.time) result.returnTime = back.time;
  }

  // Requirements, sentence by sentence so a preference in one sentence does not soften another.
  const sentences = lower.split(/[.;!?]|\bbut\b/).map((s) => s.trim()).filter(Boolean);
  const seen = new Map<RequirementKind, ParsedRequirement>();
  const put = (req: ParsedRequirement) => {
    const prior = seen.get(req.kind);
    if (!prior || (prior.level === "preference" && req.level === "essential")) seen.set(req.kind, req);
  };
  for (const s of sentences) {
    const level: "essential" | "preference" = PREFERENCE_WORDS.test(s) ? "preference" : "essential";
    if (/step[- ]?free|level access|ramp or elevator/.test(s)) put({ kind: "step_free", level });
    if (/avoid(ing)? stairs|no stairs|without stairs|stairs[- ]?free|can'?t (?:do|use|climb) stairs/.test(s)) put({ kind: "avoid_stairs", level });
    if (/wheelchair[- ](?:accessible|compatible|friendly)? ?(?:bus|train|vehicle|transport|transportation|ride|buses|vehicles)|accessible (?:bus|vehicle|vehicles|buses)/.test(s)) {
      put({ kind: "wheelchair_vehicle", level });
    } else if (/\b(?:i|we)\b.{0,12}\buse(?:s)? a (?:manual |power |electric )?wheelchair|\bwheelchair user\b/.test(s)) {
      put({ kind: "step_free", level });
      put({ kind: "wheelchair_vehicle", level });
    }
    if (/restroom|bathroom|toilet|washroom/.test(s)) put({ kind: "accessible_restroom", level });
    if (/places? to (?:rest|sit)|somewhere to (?:rest|sit)|benches|bench|seating|rest stops?|sit down/.test(s)) put({ kind: "rest_opportunity", level });
    const walk = s.match(/walk(?:ing)?[^.\d]{0,40}?(\d{2,4})\s*(m\b|meters?|metres?|ft\b|feet|foot)/) ?? s.match(/(\d{2,4})\s*(m\b|meters?|metres?|ft\b|feet|foot)[^.\d]{0,12}walk/);
    if (walk && walk[1] && walk[2]) {
      const raw = Number(walk[1]);
      const meters = /^(ft|feet|foot)/.test(walk[2]) ? feetToMeters(raw) : raw;
      if (meters >= 50 && meters <= 5000) put({ kind: "max_walk", level, maxMeters: meters });
    } else if (/\bblocks?\b/.test(s) && /walk/.test(s)) {
      result.notes.push("I cannot convert city blocks into a distance. Please enter a walking limit in meters or feet.");
    }
  }
  result.requirements = [...seen.values()];

  if (!result.originId && !result.destinationId) result.notes.push("I did not find a supported start area or destination in your description.");
  return result;
}
