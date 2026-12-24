# AccessChain Requirements

AccessChain assesses whether every essential segment of a journey is accessible according to available evidence. The first release covers wheelchair and mobility accessibility in New York City. The architecture accepts more cities and requirement types later.

Terms used below:

- **Segment**: one essential part of a journey (departure, station entry, boarding, ride, transfer, station exit, walk, destination entrance, return).
- **Observation**: one structured fact about a segment from one source, with provenance and a retrieval time.
- **Condition**: the recorded state of a segment or requirement. One of `supported`, `barrier`, `unverified`, `conflicting`, `outdated`, `unavailable`.
- **Essential requirement**: a user requirement that must hold. A **preference** is reported but never blocks.
- **Provenance class**: `live`, `saved`, `synthetic` or `unavailable`. Always shown.
- **Engine**: the deterministic evaluator in `@accesschain/core`. The LLM never decides a condition.

Requirement IDs (R1, R2, ...) are referenced from `design.md`, `tasks.md`, `SPEC_COMPLIANCE.md` and tests.

## R1 Official agentic web conformance

**User story:** As a hackathon judge, I want AccessChain to publish and execute agent networks exactly as the official specification defines, so that other agentic websites can use it.

Acceptance criteria:

1. WHEN the site is served over HTTPS THE SYSTEM SHALL publish `agent-manifest.json` with each network's `name`, `front_man` and `hocon`, `llm_router`, `peer_policy`, and `allowed_peers`.
2. THE SYSTEM SHALL publish each network as resolved, data-only JSON that passes the runtime's own validator and contains no substitutions or local paths.
3. THE SYSTEM SHALL serve the manifest, network files, `links.json` and discovery files with `Access-Control-Allow-Origin: *`.
4. THE SYSTEM SHALL run networks with the official browser runtime copied unchanged from `vendor/agentify-website/runtime`.
5. WHEN an agent needs page data THE SYSTEM SHALL expose it only through registered site actions listed in `actions.agentTools`.
6. THE SYSTEM SHALL pass `conformance/check_site.mjs` from the official repository against the deployed public URL.
7. THE SYSTEM SHALL NOT edit runtime files or hand-edit generated files.

## R2 Genuine agent execution

**User story:** As a judge, I want to see agents actually run, so that I can trust the system is not a simulation.

1. WHEN a user starts an assessment THE SYSTEM SHALL execute the AccessChain network through the official runtime and record the runtime's trace events.
2. THE SYSTEM SHALL show recorded agent activity (agent spans, tool spans, consent decisions, errors) under a collapsible section named "Behind your journey".
3. THE SYSTEM SHALL NOT display agent activity that did not occur in the trace.
4. WHEN running in deterministic demonstration mode THE SYSTEM SHALL label the mode, still execute the network through the runtime, and state that no language model was used.
5. WHEN the user supplies a router and key THE SYSTEM SHALL run the same network on that model and keep the key only in browser storage, sent only to the router.
6. THE SYSTEM SHALL NOT require an API key for ordinary local development.

## R3 Deterministic Accessibility Chain Engine

**User story:** As a traveler, I want the final assessment to follow fixed rules over evidence, so that no model can talk its way into a false assurance.

1. THE ENGINE SHALL be pure and deterministic: identical inputs, including the `now` value, produce identical output.
2. WHEN an essential segment has a fresh observation that is a barrier for an essential requirement THE ENGINE SHALL mark that segment `barrier` and the journey `barrier`.
3. WHEN an essential requirement on an essential segment has no observation THE ENGINE SHALL mark it `unverified` with reason `NO_EVIDENCE`.
4. WHEN fresh observations from different sources disagree (supported vs barrier) THE ENGINE SHALL mark the requirement `conflicting` and list every observation involved.
5. WHEN every observation for a requirement is older than its freshness threshold THE ENGINE SHALL mark it `outdated` and state the age and the threshold.
6. WHEN a source was attempted and failed and no other usable observation exists THE ENGINE SHALL mark it `unavailable`.
7. WHEN a requirement's only support is user-reported THE ENGINE SHALL NOT mark it `supported`.
8. WHEN the only observation is the absence of a report (for example no outage listed) THE ENGINE SHALL treat it as no evidence of support (`ABSENCE_NOT_PROOF`).
9. THE ENGINE SHALL mark a journey `supported` only when every applicable essential requirement on every essential segment has fresh, adequate supporting evidence and no conflicting or barrier evidence.
10. THE ENGINE SHALL NOT output percentages or scores of accessibility.
11. EVERY decision (requirement, segment, journey) SHALL include a machine-readable reason code, a human-readable explanation and the observation IDs relied on.
12. THE ENGINE SHALL never emit the words "guaranteed", "safe" or "fully accessible" in any status or explanation, and every assessment SHALL carry a statement that conditions can change.
13. WHEN a preference is unmet or unverified THE ENGINE SHALL report it separately without changing the journey condition.
14. WHEN a walking segment lacks a provider-supplied or documented-method distance and the user set a maximum walking distance THE ENGINE SHALL mark it `unverified` (`WALK_DISTANCE_UNKNOWN`). It SHALL NOT use straight-line distance.
15. THE ENGINE SHALL compare alternative candidates by re-evaluating every essential segment of each, never inheriting a condition from the original journey.
16. THE ENGINE SHALL diff two assessments and report which segments changed, the old and new condition and the reason.

## R4 Data sources and provenance

**User story:** As a traveler, I want to know where each fact came from and how old it is.

1. THE SYSTEM SHALL keep `live`, `saved`, `synthetic` and `unavailable` data visibly distinct in every view that shows an observation.
2. WHEN a source fails THE SYSTEM SHALL record an `unavailable` observation with the failure reason and SHALL NOT fabricate a replacement.
3. THE SYSTEM SHALL record for every observation: source name, URL, authority (`official`, `user_reported`, `derived`), retrieval time, and the relevant excerpt or field.
4. BEFORE implementing each adapter THE SYSTEM SHALL verify feed availability, schema, attribution terms and network access, and record the result in `DATA_SOURCES.md`.
5. THE SYSTEM SHALL ship timestamped fixtures for reproducible demonstrations and tests, each labeled with its provenance class.
6. THE SYSTEM SHALL NOT assume a missing elevator outage means an elevator works.
7. THE SYSTEM SHALL display attribution required by each data provider.

## R5 Multi-agent architecture

1. THE SYSTEM SHALL define a Journey Coordinator front agent and Transit, Station, Venue, Evidence and Alternative agents, each with a distinct purpose and only the tools it needs.
2. THE SYSTEM SHALL NOT give agents unrestricted network access or personal data. Home addresses SHALL NOT be sent to agents beyond the minimum needed.
3. WHERE feasible THE SYSTEM SHALL publish at least two supporting networks as separately hosted agentic sites, and the main site's runtime SHALL load and execute them through the official peer mechanism, after visitor consent.
4. THE SYSTEM SHALL describe peer networks as AccessChain-developed adapters, and SHALL NOT imply that MTA, venues or agencies are partners.
5. THE SYSTEM SHALL enforce the runtime's consent, validation and execution budgets and SHALL NOT bypass them.
6. A second agentic website SHALL be able to discover and execute an AccessChain network by URL.

## R6 Landing page

1. THE PAGE SHALL show the headline "Your destination is accessible. Is your journey?", a short supporting paragraph, and two actions: "Plan my journey" and "Explore a sample journey".
2. THE PAGE SHALL include an original lightweight illustration of home, station, elevator, destination and route connections.
3. THE PAGE SHALL include an interactive example, labeled illustrative, in which an elevator outage changes the status of one segment and an alternative appears.
4. THE PAGE SHALL include a compact research section citing the US Bureau of Transportation Statistics (18.6 million Americans aged five and older with self-reported travel-limiting disabilities in 2022) with the source link.
5. THE PAGE SHALL NOT contain invented statistics, testimonials, customers, partnerships or claims of real-world improvement.
6. THE HEADER SHALL contain the logo, Plan a journey, How it works, Explore and Developers.

## R7 Ari companion

1. THE SYSTEM SHALL include an original 2D character, Ari, built with CSS/SVG, with states: idle, checking, barrier found, explaining alternative, success, waiting for confirmation, unavailable or uncertain.
2. Ari's state SHALL derive from actual application state. Ari SHALL NOT animate as checking when the app is showing saved fixtures.
3. Ari SHALL appear on the landing page, planner, assessment progress, barrier explanation, and where more information is needed, without covering controls or status.
4. WHEN the user activates Ari THE SYSTEM SHALL open an accessible assistance panel scoped to the current journey, segment, requirements and evidence. The panel SHALL NOT open automatically.
5. THE USER SHALL be able to hide or minimize Ari, and every feature SHALL work without Ari.
6. THE SYSTEM SHALL respect `prefers-reduced-motion`, play no audio and use no flashing.
7. Ari SHALL NOT modify or invent observations.

## R8 Journey planner

1. THE PLANNER SHALL accept start, destination, departure time and optional return time through standard accessible form controls.
2. THE PLANNER SHALL offer a natural-language option through Ari without making it the only way to plan.
3. THE PLANNER SHALL support requirements: step-free access, wheelchair-compatible transportation, maximum walking distance, accessible restrooms, rest opportunities and stair avoidance, each marked essential or preference.
4. THE PLANNER SHALL NOT ask for a diagnosis or medical history.
5. THE PLANNER SHALL offer autocomplete only when a real location provider is configured. Otherwise it SHALL accept plain text or curated demonstration locations without inventing search results.
6. THE PLANNER SHALL explain geographic coverage (curated NYC journeys) and offer a one-click sample journey without an account.

## R9 Interactive results

1. ON desktop THE PAGE SHALL show the timeline on the left and the map on the right. ON mobile it SHALL lead with the summary and segment list and offer a Map/List switch.
2. WHEN the user selects a segment in the timeline or on the map THE OTHER view SHALL reflect the selection.
3. EVERY segment SHALL display its condition with an icon and text, never color alone.
4. THE PAGE SHALL show duration and distance only when a provider supplies them or a documented estimation method applies, and SHALL label which.
5. THE PAGE SHALL NOT present straight-line distances as walking routes or draw illustrative paths as verified routes.
6. THE PAGE SHALL provide a map-independent textual itinerary with the same essential information.
7. THE MAP SHALL use MapLibre with appropriately licensed data and visible attribution, and the page SHALL remain fully usable when the map fails to load.

## R10 Alternatives

1. WHEN a barrier exists THE PAGE SHALL show the exact affected segment and why it matters for the user's requirements.
2. THE SYSTEM SHALL compare alternatives on duration, transfers, walking distance, known barriers and outstanding verification items.
3. THE SYSTEM SHALL NOT invent transport availability or route geometry.
4. THE PAGE SHALL explain the tradeoff of each alternative in plain language.

## R11 Monitoring

1. THE USER SHALL be able to reassess a saved journey manually.
2. WHEN updated evidence changes a condition THE SYSTEM SHALL identify the segment, record the reason, and update assessment, map and timeline together.
3. THE SYSTEM SHALL state that reassessment happens only while the site is open or when the user refreshes, and SHALL NOT imply background monitoring.

## R12 Evidence explorer

1. THE PAGE SHALL show, per assessment, the source, URL, retrieval time, official or user-reported authority, provenance class, the observation, and why it affected the journey.
2. WHEN sources conflict THE PAGE SHALL show them side by side.
3. Ari MAY explain a source in simpler language and SHALL NOT alter the observation.
4. THE PAGE SHALL separate "what is known" from "what is uncertain".

## R13 Saved journeys and privacy

1. THE USER SHALL be able to save, rename, reopen and delete journeys in browser storage without an account.
2. THE SYSTEM SHALL NOT persist home addresses or sensitive personal data unnecessarily, SHALL explain what is stored, and SHALL provide a "Clear saved data" action.
3. THE SYSTEM SHALL NOT send saved data to a server in the default configuration.

## R14 Journey report

1. THE REPORT SHALL include itinerary, requirements, source references with timestamps, barriers, alternatives, outstanding items and the generation date.
2. THE REPORT SHALL state it reflects information available at generation time and does not certify future accessibility.
3. THE REPORT SHALL be readable on mobile, printable, downloadable and usable offline.

## R15 Responsive and mobile

1. THE SITE SHALL work at 320, 375, 390, 768, 1024 and 1440 px widths without horizontal scrolling or overlap.
2. ON mobile THE SITE SHALL provide bottom navigation: Plan, My journeys, Explore, Settings, and keep the primary action within reach.
3. THE SITE SHALL respect safe areas and virtual keyboards. Ari SHALL NOT cover form fields, navigation, map controls or status.
4. RESIZING while an assessment or assistance panel is open SHALL NOT lose state or break layout.

## R16 Accessibility of AccessChain itself (WCAG 2.2 AA target)

1. THE SITE SHALL use semantic HTML, full keyboard operation, visible focus, descriptive labels, accessible dialogs, live-region announcements for important changes, meaningful alternative text and touch targets of at least 24 CSS px (target 44 px for primary controls).
2. THE SITE SHALL support browser text zoom, high contrast, reduced motion and an optional large-text setting.
3. THE SITE SHALL provide equal access to essential map information through text.
4. THE SITE SHALL pass automated axe-core checks on each page in both themes, and manual keyboard checks SHALL be recorded in `ACCESSIBILITY_AUDIT.md`.
5. THE PROJECT SHALL document performed checks and SHALL NOT claim WCAG certification.

## R17 Visual design and themes

1. THE SITE SHALL use the specified palette (#183D3B, #287C69, #D9EDE4, #F8F7F2, #D77D63, #456FA6, text #182B2A) with amber for attention states.
2. THE SITE SHALL provide consistent light and dark themes, each with readable contrast and distinguishable status colors.
3. THE SITE SHALL NOT use 3D, WebGL, Three.js, glassmorphism, glowing AI orbs, purple gradients or decorative numbering.

## R18 Developer portal and package

1. THE SITE SHALL provide a developer page with the public manifest, network definitions, example requests, agent capabilities and interoperability instructions.
2. `@accesschain/core` SHALL be independently buildable with schema, evidence validation, freshness, conflict detection, assessment, examples and tests.
3. THE DOCS SHALL describe the schema as an open-source proposal, not a standard.

## R19 AccessBench

1. THE PROJECT SHALL provide a reproducible benchmark with source-grounded and controlled synthetic cases covering barriers, missing observations, stale evidence, conflicts, transfers, destination entrances and alternatives. Target is 100 cases and quality takes priority over count.
2. EXPECTED outcomes SHALL be committed before the first evaluation run, and the commit SHALL be identifiable.
3. THE BENCHMARK SHALL measure barrier detection, incorrect accessibility assurances, unknown-data handling, evidence-reference correctness and alternative validation, and compare complete-journey evaluation with a destination-only check on the same data.
4. DETERMINISTIC engine tests, real-LLM evaluation and user testing SHALL be reported separately. All results, including failures, SHALL be published.

## R20 Documentation, security and licensing

1. THE REPO SHALL contain README, ARCHITECTURE, SPEC_COMPLIANCE, API_CONTRACT, DATA_SOURCES, SECURITY, PRIVACY, ACCESSIBILITY_AUDIT, RESEARCH, BENCHMARK, SDK_GUIDE, DEMO_GUIDE, LIMITATIONS and a deployment guide.
2. SPEC_COMPLIANCE.md SHALL mark every requirement incomplete until its verification test has run.
3. THE REPO SHALL NOT contain API keys or personal data.
4. THE LICENSE SHALL be confirmed with the project owner before it is committed.

## R21 Acceptance scenario (final)

A judge SHALL be able to: open the public site, choose a sample journey with no registration, set requirements, watch genuine agent execution, inspect a correctly identified barrier, read its evidence, and examine an alternative. A second compatible agentic site SHALL be able to discover and run an AccessChain network. The site SHALL work on mobile, by keyboard, without animation and without using Ari, and SHALL distinguish live, saved and synthetic data throughout.
