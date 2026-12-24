# Evidence directory

Evidence gathered during development and verification of AccessChain for the Open Agentic Web Challenge.

| Folder / file | Contents |
| --- | --- |
| `tests/` | `typecheck.txt`, `core-vitest.txt` (207 tests), `app-unit-vitest.txt` (44 tests), `runtime-node-tests.txt` (11 tests), `playwright-summary.json` (108 tests), `secret-scan.txt`, `production-build-root.txt` |
| `conformance/` | Official `conformance/check_site.mjs` output against the production build, served locally at the repository root and under an emulated `/AccessChain/` sub-path, plus the same check and a 53-route check against the public site `https://sunji2468.github.io/AccessChain/` (`public-*`) |
| `interoperability/` | Official `check_partner.mjs` output in both directions (AccessChain to peer, peer to AccessChain), the peer's own file check, and a summary of the Playwright consent/BYOK/peer tests |
| `accessbench/` | `results.json` (107/107 passing) and `METHODOLOGY.md` |
| `accessibility/` | `automated-results.md`: axe-core and keyboard-navigation results, read from the Playwright run in `tests/playwright-summary.json` |
| `screenshots/` | Real-browser screenshots (desktop 1440x900, mobile 390x844) of ten key views, captured against a live local server |
| `demo/WALKTHROUGH.md` | Two-minute demonstration script |
| `ARCHITECTURE.md` | Architecture diagram (Mermaid) and the properties it illustrates |

## What is, and is not, covered here

- **Covered, verified locally:** typecheck, unit tests, runtime tests, the full Playwright suite (including
  axe-core and keyboard-only navigation), AccessBench, a secret scan of the full git history, the production
  build served both at the repository root and under a GitHub Pages-style sub-path, a 53-route direct-load and
  refresh check, and the peer consent/BYOK flow tested against a stand-in HTTP mock of a model provider.
- **Covered, verified publicly:** the official conformance check (PASS, including S2 HTTPS) and the 53-route
  check against `https://sunji2468.github.io/AccessChain/`.
- **Not covered yet:** the official check's P2 (a real model request through a real Otari key), and a
  cross-origin partner check between two publicly hosted sites. See `docs/SPEC_COMPLIANCE.md` for the status of every requirement and exactly what remains.
