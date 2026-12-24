# AccessBench: methodology and results

AccessBench is a set of 107 test cases against the deterministic rules engine in `@accesschain/core`
(`packages/core/bench/accessbench.ts`). Each case states, in its own description, the rule it checks. The
expected answer is written from that stated rule before the case is run; it is never copied from the engine's
own output.

## What it checks and does not check

- **Checks:** that the engine's output matches a rule its own authors wrote down. This is a check of internal
  consistency and rule coverage, run with every code change (`packages/core/test/accessbench.test.ts` runs the
  same 107 cases as part of the normal test suite).
- **Does not check:** whether an assessment is correct for a real building or a real rider. AccessBench has no
  connection to real-world outcomes and makes no accuracy claim. It is not validated against travelers with
  disabilities or against venue operators.

## Rules covered

Source: comment block at the top of `packages/core/bench/accessbench.ts`.

| Rule | Statement | Cases |
| --- | --- | --- |
| R1 | A documented barrier at any part of the path, or a complete set of opening hours that excludes the arrival time, blocks. | 68 |
| R2 | Support needs entrance-level evidence for the entrance itself, evidence for the approach, and hours that cover the arrival time. | 16 |
| R3 | A statement about the whole building is never accepted for a single entrance. | 18 |
| R4 | Missing evidence, and hours that are only partly documented, leave a result unverified. Absence of a report is not proof. | 45 |
| R5 | A requirement that is not essential for the trip never changes the result. | 4 |
| R6 | Evidence for a requirement that a part of the journey does not need is ignored. | 4 |
| R7 | Current-status evidence, such as an equipment outage, overrides design-level support. | 7 |

Cases are often tagged with more than one rule, so the counts above do not sum to 107.

## Case groups

| Group | What it exercises | Cases |
| --- | --- | --- |
| `entrance-evidence` | One entrance, every combination of entrance / approach / hours evidence | 72 |
| `entrance-choice` | Two entrances (main + alternative), every combination of condition on each | 13 |
| `journey` | A full multi-segment journey: full support, missing evidence per segment, non-essential gaps, barriers per segment, stale or outdated reads, outage-overrides-design | 22 |

## Result

**107 of 107 cases pass. 0 fail.** Engine: `@accesschain/core` deterministic engine. No language model is
involved in computing any case.

Full machine-readable results: `results.json` in this folder, copied from `apps/web/public/accessbench.json`
(the same file the Developers page reads at runtime to show the live pass count).

## Reproducing

```shell
npm run bench -w @accesschain/core
```

This re-runs every case and rewrites `docs/accessbench/results.json` and `apps/web/public/accessbench.json`.
