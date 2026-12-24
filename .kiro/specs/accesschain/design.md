# AccessChain Design

## 1. Repository layout

```
vendor/agentify-website/     Official skill, scripts and runtime (unmodified, see vendor/PROVENANCE.md)
packages/core/               @accesschain/core: schema, evidence, freshness, conflicts, assessment (no DOM, no network)
apps/web/                    Vite + React + TypeScript app and the published agent artifacts (public/)
apps/peer-transit/           Separately hosted static agentic site: transit evidence network (later task)
apps/peer-venue/             Separately hosted static agentic site: venue evidence network (later task)
evidence/                    AccessBench cases, scripts, frozen expectations and actual results
docs/ and root *.md          Required documentation
.kiro/specs/accesschain/     This spec
```

## 2. Layers and trust boundaries

```
 React UI  ──reads/writes──>  Journey store (state, saved journeys in localStorage)
    │                              │
    │                              ├── Engine (@accesschain/core, pure)   <-- decides conditions
    │                              └── Evidence store (observations with provenance)
    │
 Page object  window.AccessChainPage   <── wrapped by public/site-actions.js (registered site actions)
    │
 Official runtime (public/runtime, unmodified)
    │ runs
 Agent network (accesschain_journey.network.json)
    ├── journey_coordinator (front) ── delegates ──> transit_agent, station_agent, venue_agent, evidence_agent, alternative_agent
    ├── transit_agent  ── peer network (separate origin, after consent)
    └── venue_agent    ── peer network (separate origin, after consent)
    │
 LLM router (default: labeled deterministic mock; optional BYOK via Otari or any OpenAI-compatible router)
```

Rules:

- Agents read data and propose structured results only through registered site actions. Actions validate inputs with Zod before touching the store.
- Agents may write a **candidate itinerary** and **observations** to the page store. The Engine alone computes assessments from those. No action lets an agent set a condition.
- Every observation carries provenance. Agents cannot create an observation with `origin: live` unless an adapter produced it from a real response.
- Ari's panel messages are produced by the same runtime. The panel only passes the selected journey, segment and requirement IDs, never raw home addresses.

## 3. Core data model (`@accesschain/core`)

```ts
type Condition = 'supported' | 'barrier' | 'unverified' | 'conflicting' | 'outdated' | 'unavailable'
type RequirementKind = 'step_free' | 'wheelchair_vehicle' | 'max_walk' | 'accessible_restroom' | 'rest_opportunity' | 'avoid_stairs'
type Level = 'essential' | 'preference'
type Provenance = 'live' | 'saved' | 'synthetic' | 'unavailable'
type Authority = 'official' | 'user_reported' | 'derived'
type EvidenceKind = 'static_facility' | 'schedule_attribute' | 'equipment_status' | 'service_alert' | 'venue_statement' | 'user_report' | 'computed'

interface Requirement { id: string; kind: RequirementKind; level: Level; params?: { maxMeters?: number } }
interface Segment { id: string; kind: SegmentKind; label: string; essential: boolean; applies?: RequirementKind[]; walk?: { meters?: number; distanceSource?: 'provider' | 'documented_estimate'; method?: string } }
interface Source { id: string; name: string; url: string; authority: Authority; license?: string; attribution?: string }
interface Observation {
  id: string; segmentId: string; requirement: RequirementKind
  finding: 'supported' | 'barrier' | 'unknown' | 'source_unavailable'
  basis: 'positive_statement' | 'absence_of_report' | 'failure'
  evidenceKind: EvidenceKind; claim: string; excerpt?: string
  sourceId: string; provenance: Provenance
  retrievedAt: string; observedAt?: string; failureReason?: string
}
interface Journey { id: string; label: string; city: string; segments: Segment[]; durationMinutes?: { value: number; source: 'provider' | 'documented_estimate'; method?: string }; transfers?: number }
interface Assessment { journeyId; assessedAt; engineVersion; status: Condition; reasonCode; explanation; disclaimer; segments: SegmentAssessment[]; requirements: RequirementAssessment[]; preferences: PreferenceNote[]; recheck: RecheckItem[] }
```

### 3.1 Evaluation algorithm

For each segment `s` and each requirement `r` with `r.level = essential` where `r.kind` applies to `s`:

1. `obs` = observations for `(s, r.kind)`, plus observations for kinds the requirement derives from (`avoid_stairs` also uses `step_free`).
2. Remove nothing silently. Classify each observation: `fresh` if `now - (observedAt ?? retrievedAt) <= maxAge(evidenceKind)`, else `stale`. `absence_of_report` observations never support. `user_report` authority never supports alone.
3. Decide, in order:
   1. `walk` requirement `max_walk`: distance missing → `unverified/WALK_DISTANCE_UNKNOWN`; above limit → `barrier/WALK_EXCEEDS_LIMIT`; else supported by derived observation id `walk:<segment>`.
   2. Observations from the same source and evidence kind: only the newest reading counts, older ones are kept as `superseded` evidence.
   3. Fresh `barrier` and fresh `supported` → `conflicting/SOURCE_CONFLICT`, except that a current-status barrier (`equipment_status`, `service_alert`) supersedes design-level support (`static_facility`, `schedule_attribute`, `venue_statement`): that is a `barrier`, because the access exists by design but is not available now.
   4. Fresh `barrier` → `barrier/BARRIER_CONFIRMED`.
   5. Fresh `supported` from official or derived source → `supported/SUPPORTED_BY_EVIDENCE`. Only user-reported → `unverified/USER_REPORT_ONLY`.
   6. A stale barrier newer than all fresh support → `outdated/STALE_BARRIER_NEWER_THAN_SUPPORT`. Segment `requiredEvidence` kinds (for example `equipment_status`) must each have fresh positive evidence, else `unverified`, `outdated` or `unavailable`.
   7. Any stale observation (no fresh usable) → `outdated/EVIDENCE_STALE` (age and limit in explanation).
   8. Any `source_unavailable` → `unavailable/SOURCE_UNAVAILABLE`.
   9. Only `absence_of_report` or `unknown` → `unverified/ABSENCE_NOT_PROOF` or `NO_EVIDENCE`.
4. Segment condition = worst requirement condition by severity order `barrier > conflicting > outdated > unavailable > unverified > supported`. A segment with no applicable essential requirement is `supported` with reason `NO_ESSENTIAL_REQUIREMENT_APPLIES`.
5. Journey condition = worst condition across essential segments by the same order. Non-essential segments are reported, not counted.
6. Preferences use the same per-requirement logic but are collected in `preferences` and never change `status`.
7. `recheck` lists every item that is `outdated`, `unavailable`, `unverified` or `conflicting`, with the action needed.

Default freshness (all overridable): `equipment_status` 30 min, `service_alert` 15 min, `schedule_attribute` 90 days, `static_facility` 365 days, `venue_statement` 365 days, `user_report` 7 days, `computed` follows its inputs.

Status wording: `supported` is shown as "Supported by available evidence". There is no "safe", "guaranteed" or "fully accessible" wording anywhere, enforced by a test that scans every string the engine can produce.

## 4. Agents

| Agent | Purpose | Tools (site actions unless noted) |
| --- | --- | --- |
| journey_coordinator (front) | Reads request, delegates, composes candidate itinerary | sub-agents; `website_get_journey_request`, `website_submit_candidate_itinerary` |
| transit_agent | Transit schedules and wheelchair boarding attributes | `website_get_transit_facts`; peer network (transit evidence site) |
| station_agent | Station pathways, entrances, equipment outages | `website_get_station_facts` |
| venue_agent | Venue entrance and facility accessibility | `website_get_venue_facts`; peer network (venue evidence site) |
| evidence_agent | Lists missing, stale, contradictory evidence | `website_list_evidence_gaps` |
| alternative_agent | Candidate alternatives around a barrier | `website_find_alternative_candidates` |

The deterministic evaluator is exposed as `website_evaluate_journey` (read). Agents can request an evaluation and report it, and cannot change it.

All actions are `read` or `write` with effect limited to in-page state that the user can discard. No action is `irreversible` in v1, and none sends data off device.

## 5. Inference modes

1. **Deterministic demo mode** (default, offline): a clearly labeled planner implements the runtime's LLM client interface for `browser://mock`. It decides each agent's tool calls from a fixed playbook and writes template summaries. The agent loop, validation, tool dispatch, delegation, budgets and traces are the real runtime. UI text says "Demonstration mode: no language model".
2. **BYOK** through the runtime's settings panel (Otari or any OpenAI-compatible router). The manifest's `byok_router` names the default (Otari).
3. **Publisher router** (optional, deployment-time) via `llm_router.publisher_funded`.

## 6. Data adapters

Adapters turn a source response into `Observation[]` with provenance. They run in a minimal Node server (`apps/server`, optional) only where CORS or secrets require it, and the browser otherwise reads committed fixtures. Each adapter is verified against the real feed before it is written (R4.4) and documented in `DATA_SOURCES.md`. Fixtures are JSON files with `capturedAt`, `source` and `provenance`.

## 7. UI architecture

- React Router routes: `/`, `/plan`, `/journey/:id`, `/journey/:id/evidence`, `/journey/:id/report`, `/journeys`, `/explore`, `/developers`, `/settings`.
- Styling: plain CSS with custom properties (tokens), one stylesheet per layer. No UI framework. Dark mode via `[data-theme]` with system default.
- Fonts: system serif stack for headings (no network fonts) unless a licensed self-hosted font is added with its license file.
- Ari: inline SVG with CSS-state classes. State comes from a single `useAriState()` that reads the assessment store: `idle`, `checking` (only while a live runtime run is in progress), `barrier`, `alternative`, `success`, `confirm`, `uncertain`. In saved-fixture view, "checking" is never used.
- Map: MapLibre GL JS, lazy-loaded, behind an error boundary. Tiles: provider to be selected after verifying terms (R9.7). Segments are shown as station/venue markers from provider coordinates. No path lines unless a provider supplies geometry.
- Text itinerary is the primary data structure. The map and timeline are two views over `Assessment`.

## 8. Testing strategy

- Unit: Vitest in `packages/core` for every rule, plus property-style invariants (never `supported` with any non-supported essential requirement; deterministic).
- Runtime: Node tests against the real runtime with a scripted model; Playwright in Chromium with the runtime UI.
- UI: Playwright at 320/375/390/768/1024/1440, axe-core in light and dark, keyboard flows, reduced motion, text zoom.
- Conformance: official `conformance/check_site.mjs` against local and deployed URLs.
- Benchmark: `evidence/` scripts, frozen expectations committed before the first run.

## 9. Open decisions (need the owner)

- License choice (proposal: Apache-2.0, matching the vendored runtime). Not committed until confirmed.
- Map tile provider and hosting domain. Chosen after a terms check.
- Whether to host the final site and peers on one domain with subpaths or separate domains (separate origins are needed to demonstrate cross-origin peers).
