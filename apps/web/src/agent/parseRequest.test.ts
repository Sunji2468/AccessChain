import { describe, expect, it } from "vitest";
import { parseRequest, type ParsedLocation } from "./parseRequest";
import { demoPlan } from "./demoPlanner";

const locations: ParsedLocation[] = [
  { id: "park-slope-brooklyn", label: "Park Slope, Brooklyn", role: "start", aliases: ["park slope"] },
  { id: "jackson-heights-queens", label: "Jackson Heights, Queens", role: "start", aliases: ["jackson heights"] },
  { id: "brooklyn-museum", label: "Brooklyn Museum", role: "destination", aliases: ["brooklyn museum"] },
  { id: "met", label: "The Metropolitan Museum of Art", role: "destination", aliases: ["the met", "met museum"] },
];

describe("parseRequest", () => {
  it("reads places, times and a requirement", () => {
    const p = parseRequest("From Park Slope to the Brooklyn Museum at 10am, step-free, and return at 4pm.", locations);
    expect(p.originId).toBe("park-slope-brooklyn");
    expect(p.destinationId).toBe("brooklyn-museum");
    expect(p.departTime).toBe("10:00");
    expect(p.returnTime).toBe("16:00");
    expect(p.requirements).toContainEqual({ kind: "step_free", level: "essential" });
  });

  it("separates preferences from essentials by sentence", () => {
    const p = parseRequest("I need step-free access. I would prefer places to sit.", locations);
    expect(p.requirements).toContainEqual({ kind: "step_free", level: "essential" });
    expect(p.requirements).toContainEqual({ kind: "rest_opportunity", level: "preference" });
  });

  it("converts feet to meters and keeps meters", () => {
    expect(parseRequest("walking no more than 800 ft", locations).requirements).toContainEqual({ kind: "max_walk", level: "essential", maxMeters: 244 });
    expect(parseRequest("I can walk up to 300 meters at a time", locations).requirements).toContainEqual({ kind: "max_walk", level: "essential", maxMeters: 300 });
  });

  it("does not guess am or pm for a bare hour from 1 to 6", () => {
    const p = parseRequest("From Park Slope to the Met at 3", locations);
    expect(p.departTime).toBeUndefined();
    expect(p.notes.join(" ")).toMatch(/morning or afternoon/);
  });

  it("does not convert city blocks into a distance", () => {
    const p = parseRequest("I can only walk two blocks. From Park Slope to the Met.", locations);
    expect(p.requirements.find((r) => r.kind === "max_walk")).toBeUndefined();
    expect(p.notes.join(" ")).toMatch(/blocks/);
  });

  it("reports an unsupported place instead of substituting one", () => {
    const p = parseRequest("From Atlantis to Narnia", locations);
    expect(p.originId).toBeUndefined();
    expect(p.destinationId).toBeUndefined();
    expect(p.notes.join(" ")).toMatch(/did not find a supported/);
  });

  it("treats a stated wheelchair user as proposing step-free and a wheelchair-compatible vehicle, for review", () => {
    const kinds = parseRequest("I use a wheelchair. Going to the Met.", locations).requirements.map((r) => r.kind);
    expect(kinds).toEqual(expect.arrayContaining(["step_free", "wheelchair_vehicle"]));
  });
});

describe("demoPlan", () => {
  const coordinator = { role: "system", content: "You are the Journey Coordinator for AccessChain." };
  const tools = ["evidence_agent", "website_list_supported_locations", "website_propose_journey_request"];

  it("lists locations first, then proposes only parsed values", () => {
    const first = demoPlan([coordinator, { role: "user", content: "Park Slope to the Met, step-free" }], tools, locations);
    expect(first.toolCall?.name).toBe("website_list_supported_locations");
    const second = demoPlan(
      [coordinator, { role: "user", content: "Park Slope to the Met, step-free" }, { role: "tool", name: "website_list_supported_locations", content: JSON.stringify({ status: "succeeded", result: { locations: [] } }) }],
      tools,
      locations,
    );
    expect(second.toolCall?.name).toBe("website_propose_journey_request");
    expect(second.toolCall?.arguments).toEqual({ originId: "park-slope-brooklyn", destinationId: "met", requirements: [{ kind: "step_free", level: "essential" }] });
  });

  it("answers plainly when it cannot read the request", () => {
    const step = demoPlan([coordinator, { role: "user", content: "hello there" }], tools, locations);
    expect(step.toolCall).toBeUndefined();
    expect(step.content).toMatch(/demonstration mode/i);
  });

  it("never claims anything was applied", () => {
    const step = demoPlan(
      [
        coordinator,
        { role: "user", content: "Park Slope to the Met" },
        { role: "tool", name: "website_list_supported_locations", content: JSON.stringify({ status: "succeeded", result: {} }) },
        { role: "tool", name: "website_propose_journey_request", content: JSON.stringify({ status: "succeeded", result: { ok: true } }) },
      ],
      tools,
      locations,
    );
    expect(step.content).toMatch(/Nothing is applied until you review/);
  });
});
