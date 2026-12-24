# AccessChain roadmap

This roadmap separates what exists, what the hackathon release needs, what a production service needs, and what comes later. Status words are literal. "Done" means implemented and covered by a passing automated test. Nothing is marked done on intent.

Last updated with the repository state at the time of the commit that introduced this file.

## 1. Where the project stands

### Done (implemented and tested)

| Area | What exists | Evidence |
| --- | --- | --- |
| Deterministic engine | Requirement, segment and journey assessment with six conditions, freshness, conflicts, supersession, failed-read handling, self-attested departure, building-level evidence rule, entrance choice, diff, alternatives | 76 tests in `packages/core` |
| Real evidence | MTA station ADA flags, elevator inventory and outage feed, GTFS-derived scheduled ride times, AMNH, Brooklyn Botanic Garden and Queens Museum venue statements, OpenStreetMap entrance nodes, all with source and read time | `apps/web/scripts/capture-fixtures.mjs`, `public/data/fixtures/`, 35 app unit tests |
| Live recheck | Browser read of the MTA outage feed; failure becomes an unavailable observation and never hides earlier evidence | `src/lib/live.ts`, unit and e2e tests |
| Results experience | Timeline, Map/List switch, segment evidence, Evidence Explorer, alternatives, Behind your journey | 54 Playwright tests, axe in both themes |
| The Last 100 Meters (first version) | Entrance records, opening hours against arrival time, labeled synthetic closure, Entrance Explorer, Entrance Agent and two site actions | unit and e2e tests |
| Agent network | Six-role network design with coordinator, entrance and evidence agents running on the official runtime; labeled demonstration planner; official conformance check passed locally on the proof of concept | `apps/web/tests/`, `e2e/agent-runtime.spec.ts` |
| Design system | Approved light-first identity (ivory, forest, sage, peach; Plus Jakarta Sans), the original Ari otter, charcoal dark theme, high contrast, flat mobile bar. Landing, Explore, planner, results, entrances, saved journeys, preferences and developer pages restyled | screenshots in `docs/screenshots/`, axe on all pages |
| AccessBench | 107 cases with stated rules, a runner and published results. Written by the engine's authors, so it checks the rules, not real-world accuracy | `packages/core/bench/`, `docs/accessbench/results.json` |

### Known gaps in what exists

These are not done and are listed so nobody has to guess.

- The Transit, Station, Venue and Alternative agents described in the design are not separate network agents yet. Only coordinator, entrance and evidence agents exist.
- Peer networks (two separately hosted agentic sites), the real-model bring-your-own-key path and the consent dialog are not built. Peer consent currently fails closed in code.
- The conformance check has not been run against the current network (it ran against the early proof of concept) or against a public HTTPS deployment.
- There is no public deployment.
- Coverage is exactly three journeys. Geography beyond that is not claimed anywhere and must not be.
- No venue pages for the Brooklyn Museum or The Met were readable (blocked or rate-limited), so those venues are not covered.
- Saved journeys, preference profiles, the Explore map page, entrance detail pages, the venue portal, community reports, AccessBench, authentication and most documentation do not exist yet.

## 2. Dependencies between phases

```
Core model additions (new requirement kinds, entrance fields, schema + JSON Schema)
   ├── Phase 2 Preference profiles (needs the new requirement kinds)
   ├── Phase 3 Entrance pages and schema package (needs the entrance fields)
   │      └── Phase 8 Agent interfaces for entrances
   ├── Phase 5 Venue portal (needs the published schema and validation)
   └── Phase 9 AccessBench (needs the final schema and engine rules)

Phase 1 Explore map, saved journeys (browser storage only)
   └── Phase 4 Change detection (snapshots stored by saved journeys)
          └── Scheduled monitoring and notifications (needs a backend, section 4)

Phase 7 Data provider architecture (caching, retries, provenance classes)
   ├── Phase 6 Community reports (needs the "community" provenance class)
   └── Phase 8 Peer networks (peers publish provider output)

Backend foundation (section 4)
   ├── Phase 5 real venue accounts and version history
   ├── Phase 6 moderation, rate limits, photo handling at scale
   ├── Phase 4 monitoring and notifications
   └── Phase 10 authentication and role-based access control

Phase 11 Documentation and release depends on all phases and is written as each lands.
```

Two design rules apply to every phase:

1. **Unknown stays unknown.** New requirement kinds (parking, surfaces, door width and so on) are evaluated by the same engine. With no evidence they are unverified, never passing.
2. **No fictional coverage.** A place is covered only when its data is captured with sources. UI text about coverage is generated from the data, not written by hand.

## 3. Prioritized plan

Priority is by user value first, then by what unblocks other work.

### Release A: complete the browser product (no backend)

Everything here runs in the browser with local storage, so it can ship as static files.

1. **Core model additions** (unblocks 2, 3, 5, 9): new requirement kinds, entrance feature fields, documented door width, entrance schema with JSON Schema and validation utilities in `@accesschain/core`.
2. **Explore map and destination search** (Phase 1, flagship consumer view): map-first page, accessibility filters computed by the engine from the user's requirements, responsive information sheet, full text-based equivalent, honest coverage message.
3. **Preference profiles** (Phase 2): reusable and temporary profiles, mandatory vs preferred, new requirement kinds, no medical fields.
4. **Saved journeys with snapshots and manual recheck** (Phases 1 and 4): stored evidence snapshot, previous-versus-current comparison, changed segments and evidence, check time. Stated plainly as manual.
5. **Entrance information pages** (Phase 3): one page per entrance, comparison of entrances, sources, dates, conflicts, unresolved items.
6. **Data provider architecture** (Phase 7): provenance classes (live, snapshot, static, synthetic, community), caching, retry limits, stale handling.
7. **Peer networks, bring-your-own-key, consent dialog** (Phase 8): the hackathon requirements still missing.
8. **AccessBench** (Phase 9): done for the deterministic engine (107 cases, `npm run bench`). Still to do: cases for the agent layer and real-model runs.
9. **Venue portal demo and community report prototype** (Phases 5 and 6, client-side only, fictional venue): useful for demonstration, explicitly not a production service.
10. **Documentation, conformance check, deployment** (Phase 11).

### Release B: production service (needs a backend)

Do not start until Release A is complete and verified.

1. Backend foundation: a small Node service, a relational database, migrations, structured logging, rate limiting.
2. Authentication and accounts with roles (traveler, venue editor, moderator, administrator), opt-in only. Anonymous exploration stays available.
3. Server-side saved journeys (optional sync), scheduled rechecks, opt-in notifications.
4. Venue portal with real accounts, an ownership verification process, and append-only version history.
5. Community reports with moderation queue, photo handling with metadata stripping on the server, abuse controls.
6. Privacy, retention and data-export tooling; security review.

### Release C: expansion

1. Add geography only by capturing and validating data for it, one city at a time.
2. More providers (additional transit agencies, routing for walking distance, venue feeds).
3. Native app packaging only if the web product proves insufficient.

## 4. Why a backend is not in Release A

These items cannot be done honestly without one, so they are deferred and must not be advertised before they exist:

- Scheduled monitoring and notifications (needs something running when no tab is open).
- Multi-user venue accounts, verification and shared version history.
- Community report publishing and moderation (anyone could otherwise publish unmoderated content).
- Reliable rate limiting and role-based access control.

Until then the interface says what is true: rechecking happens while the page is open or when the traveler asks.

## 5. Verification rules for every phase

- A feature is checked off only with a passing automated test and, for interface work, a browser check at 320, 390, 768, 1024 and 1440 pixel widths.
- axe-core must pass in light, dark and high-contrast themes on every new page.
- Every new data source is verified (availability, schema, terms) before its adapter is written, and recorded in `DATA_SOURCES.md`.
- Regression suites (core, app unit, runtime, Playwright) run before each commit.
- Documentation is updated in the same change as the feature.
