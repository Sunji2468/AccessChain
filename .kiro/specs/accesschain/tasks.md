# AccessChain Tasks

A task is marked complete only after its verification step passed. Each completed task is committed and pushed to `https://github.com/Sunji2468/AccessChain.git`.

- [x] 1. Reference runtime proof of concept (R1, R2)
  - Verified: `npm test -w @accesschain/web` (5 Node tests on the real runtime), `npx playwright test` (Chromium, runtime UI), official `conformance/check_site.mjs` PASS locally with `--local-site`.
- [x] 2. Specification documents in `.kiro/specs/accesschain/` (all)
  - Verified: files exist and every later task references requirement IDs.
- [x] 3. Shared models and deterministic engine in `@accesschain/core` (R3, R18.2)
  - [x] 3.1 Zod schemas for requirement, segment, source, observation, journey, assessment
  - [x] 3.2 Freshness policy and evidence validation
  - [x] 3.3 Conflict detection and requirement evaluation
  - [x] 3.4 Segment and journey aggregation, preferences, recheck list, disclaimer
  - [x] 3.5 Alternative comparison and assessment diff
  - [x] 3.6 Wording lint test (no guarantee language) and determinism tests
  - Verified: 57 Vitest tests (rules, randomized invariants over 400 seeds, order independence, wording lint, diff, alternatives) and `tsc --noEmit` pass.
  - Design change recorded: a current-status barrier (equipment_status, service_alert) supersedes design-level support instead of conflicting with it, and a newer reading from the same source and kind supersedes an older one.
- [x] 4. Design system, landing page, Ari and planner layout (R6, R7, R8, R15, R16, R17)
  - [x] 4.1 Tokens, themes (light, dark, high contrast), typography, large-text setting
  - [x] 4.2 App shell, header, mobile bottom navigation
  - [x] 4.3 Landing page with illustration and illustrative outage demo
  - [x] 4.4 Ari character, states, hide/minimize, assistance panel shell
  - [x] 4.5 Journey planner form with requirements (essential vs preference) and sample journey
  - Verified: Playwright at 320/375/390/768/1024/1440 (no horizontal scroll on six pages), axe-core WCAG 2.2 AA tags on six pages in light and dark plus the demo and Ari panel (0 violations), Ari natural-language flow through the real runtime, Ari off, reduced-motion setting. 26 e2e, 10 unit, 8 runtime tests.
  - Owner asked to continue through all tasks, so the visual-approval stop was waived. Screenshots are in docs/screenshots.
- [x] 5. Interactive results, map, evidence explorer, alternatives (R9, R10, R12)
  - Verified: 41 Playwright tests (results flow with real MTA fixtures, live recheck success/failure/outage, return trip, self-attestation, map unavailable, map off, phone List/Map switch, axe in both themes on results and evidence pages, 320px no overflow), 24 app unit tests, 61 core tests.
  - Data verified before adapters were written: see DATA_SOURCES.md. Findings: subway GTFS has no wheelchair fields; outage feed lists outages only; station `ada` flag from data.ny.gov.
- [ ] 6. Real data sources and browser-executed agent networks (R1, R2, R4, R5)
  - [ ] 6.1 Verify MTA feeds, GTFS accessibility fields, licenses; write DATA_SOURCES.md
  - [ ] 6.2 Adapters and timestamped fixtures
  - [ ] 6.3 Full network (six agents), deterministic demo planner, BYOK path
  - [ ] 6.4 Two peer agentic sites, links.json, consent flow, cross-origin execution
- [ ] 7. Reports, saved journeys, mobile navigation, settings, monitoring (R11, R13, R14, R15)
- [ ] 8. Reusable package polish, developer portal, AccessBench (R18, R19)
- [ ] 9. Documentation set, SPEC_COMPLIANCE, deployment guide (R20)
- [ ] 10. Final verification: real browser, axe audit, production build, public deployment, official conformance on the public URL (R21)
