import { parseRequest, type ParsedLocation, type ParsedRequest } from "./parseRequest";

/**
 * Deterministic demonstration planner. It implements the runtime's language-model client
 * interface for the `browser://mock` router with fixed rules, so the real agent loop,
 * validation, tool dispatch, delegation and tracing all run without any model or API key.
 * It never invents facts: it can only call the registered tools and read the visitor's words.
 * The interface labels it as demonstration mode everywhere it is used.
 */
export interface ChatMessage {
  role: string;
  content?: unknown;
  name?: string;
  tool_calls?: unknown;
}
export interface PlanStep {
  content: string;
  toolCall?: { name: string; arguments: Record<string, unknown> };
}

const TRIP_HINT = /\b(from|to|step[- ]?free|stairs|wheelchair|restroom|bathroom|walk|rest|bench|seating)\b|\d{1,2}(:\d{2})?\s*(am|pm)\b/i;

function textOf(content: unknown): string {
  return typeof content === "string" ? content : JSON.stringify(content ?? "");
}

function lastUserIndex(messages: ChatMessage[]): number {
  for (let i = messages.length - 1; i >= 0; i -= 1) if (messages[i]?.role === "user") return i;
  return -1;
}

function toolResult(messages: ChatMessage[], name: string): { status?: string; result?: Record<string, unknown>; raw: string } | undefined {
  const start = lastUserIndex(messages);
  for (const m of messages.slice(start + 1)) {
    if (m.role === "tool" && m.name === name) {
      const raw = textOf(m.content);
      try {
        return { ...(JSON.parse(raw) as { status?: string; result?: Record<string, unknown> }), raw };
      } catch {
        return { raw };
      }
    }
  }
  return undefined;
}

function describe(parsed: ParsedRequest, labels: Map<string, string>): string {
  const bits: string[] = [];
  if (parsed.originId || parsed.destinationId) {
    bits.push(`${parsed.originId ? `from ${labels.get(parsed.originId)}` : "start not given"}${parsed.destinationId ? ` to ${labels.get(parsed.destinationId)}` : ", destination not given"}`);
  }
  if (parsed.departTime) bits.push(`depart ${parsed.departTime}`);
  if (parsed.returnTime) bits.push(`return ${parsed.returnTime}`);
  for (const r of parsed.requirements) {
    bits.push(`${r.kind.replace(/_/g, " ")}${r.maxMeters ? ` (${r.maxMeters} m)` : ""} as ${r.level === "essential" ? "essential" : "a preference"}`);
  }
  return bits.join("; ");
}

export function demoPlan(messages: ChatMessage[], toolNames: string[], locations: ParsedLocation[]): PlanStep {
  const system = textOf(messages.find((m) => m.role === "system")?.content);
  const userIdx = lastUserIndex(messages);
  const userText = textOf(messages[userIdx]?.content);
  const has = (name: string) => toolNames.includes(name);

  // Evidence Agent: read the sample journeys and report them exactly.
  if (system.includes("You are the Evidence Agent")) {
    const listed = toolResult(messages, "website_list_supported_journeys");
    if (!listed && has("website_list_supported_journeys")) return { content: "", toolCall: { name: "website_list_supported_journeys", arguments: {} } };
    const journeys = (listed?.result?.["journeys"] as Array<{ id: string; label: string }> | undefined) ?? [];
    if (journeys.length === 0) return { content: "No sample journeys could be read, so I have nothing to report." };
    return { content: `Sample journeys on this site: ${journeys.map((j) => `${j.label} (${j.id})`).join("; ")}. No accessibility evidence has been gathered for them in this step.` };
  }

  // Entrance Agent: report the engine's entrance result exactly. It adds no judgment of its own.
  if (system.includes("You are the Entrance Agent")) {
    const res = toolResult(messages, "website_assess_venue_entrances");
    if (!res && has("website_assess_venue_entrances")) return { content: "", toolCall: { name: "website_assess_venue_entrances", arguments: {} } };
    const r = (res?.result ?? {}) as Record<string, unknown>;
    if (r["ok"] !== true) return { content: `I cannot report on entrances: ${String(r["reason"] ?? "the assessment returned nothing")}` };
    const entrances = (r["entrances"] as Array<{ name: string; condition: string; toConfirm: string[]; openAtArrival: string }>) ?? [];
    const problem = r["primaryEntranceProblem"] as { explanation?: string } | null;
    const lines = entrances.map((e) => `${e.name}: ${e.condition}${e.toConfirm.length ? `, ${e.toConfirm.length} item${e.toConfirm.length === 1 ? "" : "s"} to confirm` : ""}; open at arrival: ${e.openAtArrival}.`);
    return { content: `${String(r["venue"])}. ${String(r["summary"])} ${problem?.explanation ? `The main entrance: ${problem.explanation} ` : ""}Entrances, best documented first: ${lines.join(" ")} Planned arrival: ${String(r["assumedArrival"])} ${String(r["reminder"])}` };
  }

  // Journey Coordinator.
  const proposed = toolResult(messages, "website_propose_journey_request");
  if (proposed) {
    const res = proposed.result ?? {};
    if (res["ok"] === true) {
      const prop = (res["proposal"] ?? {}) as Record<string, unknown>;
      const labels = new Map(locations.map((l) => [l.id, l.label]));
      const parsed = parseRequest(userText, locations);
      void prop;
      const notes = parsed.notes.length ? ` ${parsed.notes.join(" ")}` : "";
      return { content: `I proposed these values for the planning form: ${describe(parsed, labels)}. Nothing is applied until you review and apply them.${notes}` };
    }
    return { content: `I could not propose that: ${String(res["reason"] ?? "the page refused it")}.` };
  }

  const locationsResult = toolResult(messages, "website_list_supported_locations");
  if (locationsResult && has("website_propose_journey_request")) {
    const parsed = parseRequest(userText, locations);
    const found = parsed.originId || parsed.destinationId || parsed.departTime || parsed.returnTime || parsed.requirements.length > 0;
    if (!found) {
      return { content: `I could not find anything to put in the form. ${parsed.notes.join(" ")} Supported places are New York City start areas and a few destination venues.`.trim() };
    }
    const args: Record<string, unknown> = {};
    if (parsed.originId) args["originId"] = parsed.originId;
    if (parsed.destinationId) args["destinationId"] = parsed.destinationId;
    if (parsed.departTime) args["departTime"] = parsed.departTime;
    if (parsed.returnTime) args["returnTime"] = parsed.returnTime;
    if (parsed.requirements.length) args["requirements"] = parsed.requirements;
    return { content: "", toolCall: { name: "website_propose_journey_request", arguments: args } };
  }

  const entranceAnswer = toolResult(messages, "entrance_agent");
  if (entranceAnswer) return { content: typeof entranceAnswer.result === "string" ? entranceAnswer.result : entranceAnswer.raw.slice(0, 1500) };
  if (/\b(entrances?|get in|enter the|door|doors|way in|which entrance)\b/i.test(userText) && has("entrance_agent")) {
    return { content: "", toolCall: { name: "entrance_agent", arguments: { request: userText } } };
  }

  const delegated = toolResult(messages, "evidence_agent");
  if (delegated) return { content: `The Evidence Agent reports: ${delegated.raw.replace(/^[^{]*\{?/, "").slice(0, 600)}` };

  const parsedNow = parseRequest(userText, locations);
  const looksLikeTrip = !!(parsedNow.originId || parsedNow.destinationId) || (TRIP_HINT.test(userText) && parsedNow.requirements.length > 0);
  if (looksLikeTrip && has("website_list_supported_locations")) {
    return { content: "", toolCall: { name: "website_list_supported_locations", arguments: {} } };
  }
  if (/\b(journeys?|samples?|assess|supported|available)\b/i.test(userText) && has("evidence_agent")) {
    return { content: "", toolCall: { name: "evidence_agent", arguments: { request: userText } } };
  }
  return {
    content:
      "In demonstration mode I only read simple trip descriptions: a supported start area or venue, clock times, and needs such as step-free access. " +
      "For example: \"From Park Slope to the Brooklyn Museum at 10am, step-free, return at 4pm.\"",
  };
}
