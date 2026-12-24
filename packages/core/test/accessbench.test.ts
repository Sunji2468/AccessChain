import { mkdirSync, writeFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CASES, runBench } from "../bench/accessbench.js";
describe("AccessBench", () => {
  it("has at least 100 cases with unique ids", () => {
    expect(CASES.length).toBeGreaterThanOrEqual(100);
    expect(new Set(CASES.map((c) => c.id)).size).toBe(CASES.length);
  });
  const results = runBench();
  for (const r of results) it(`${r.id}`, () => expect(r.actual, r.description).toMatchObject(r.expected));
  it("writes the results file when BENCH_WRITE is set", () => {
    if (!process.env["BENCH_WRITE"]) return;
    mkdirSync("../../docs/accessbench", { recursive: true });
    const passed = results.filter((r) => r.pass).length;
    const body = JSON.stringify({ benchmark: "AccessBench", cases: results.length, passed, failed: results.length - passed, engine: "@accesschain/core deterministic engine", results }, null, 2);
    writeFileSync("../../docs/accessbench/results.json", body);
    writeFileSync("../../apps/web/public/accessbench.json", body);
  });
});
