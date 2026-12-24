# Compliance with the Minimum Viable Specification for a Worldwide Agentic Web

Source: `docs/worldwide_agentic_web_mvp_spec.md` in `cognizant-ai-labs/agentic-web`. Status words: **Met** means implemented and verified by a named test or check. **Partly** means some of it works. **Not met** means it is not built. Nothing is marked Met without evidence.

| Spec | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| §2.1 | A portable multi-agent network with a front agent, named agents and instructions | Met | `public/accesschain_journey.hocon` builds `accesschain_journey.network.json` (3 agents). `npm run agent:check`. |
| §2.2 | Data-only network, no coded tools without a bundle | Met | Official check N3, N4, N12. |
| §3.1 | A runtime usable from a normal web page that runs the published graph in JavaScript | Met | The unmodified official runtime (`vendor/agentify-website/runtime`) runs the network in the page. Official check P1. |
| §3.1 | Validate arguments and show the user the destination before a write or irreversible operation | Met, not exercised | Every AccessChain action is a read. The runtime asks before any irreversible action. Official check P4 reports none to ask about. |
| §3.2 | Contacting a peer site names its origin and purpose and needs the user's approval each time | Met | `PeerConsent` dialog. `e2e/peer.spec.ts` (allow, decline, Escape). Official check P5 passes with a partner configured. |
| §3.2 | Peer sites are independently hosted | Partly | `peer-site/` runs on a separate local origin and is tested there (`e2e/peer.spec.ts`, `npm run peer:check`). No second **public** host exists yet, so cross-site discovery and consent have not been verified publicly. |
| §3.3 | Public files: manifest, network file, `links.json` with CORS | Met | Official check M1 to M5, L1, N1, N2. |
| §3.3 | HTTPS | Met | Official check S2 passes on `https://sunji2468.github.io/AccessChain/` (`docs/evidence/conformance/public-check-site.txt`). |
| §3.4 | Browser origin requirements | Met | Static site, no cookies, CORS on public files. |
| §4 | Pluggable inference: a default router and bring-your-own-key | Met | Default is the labeled browser demonstration planner. A visitor's key (Otari, OpenAI, Anthropic, Google AI Studio, Groq, OpenRouter) runs the network on their model. `e2e/byok.spec.ts`. Official check P1, P6. |
| §4 | The key stays in the browser and goes only to the selected router | Met | `e2e/byok.spec.ts` records every request. Official check P6. The key is stored only if the visitor ticks "Remember". |
| §4 | The real model accepts the page's requests | Not verified | Official check P2 needs `CONFORMANCE_OTARI_API_KEY`. The public check ran without one, so P2 is INFO. Only tested against a stand-in HTTP mock of a provider's API, which is not a real-model result. |
| §5 | Consent, privacy and safety | Met | No account, no server, no analytics. Journey rules are deterministic and never delegated to a model. Entrance statements about a whole building never count for one entrance. |
| §6 | Run the network, call an internal agent and a grounded capability | Met | Official check P1, P3. `e2e/agent-runtime.spec.ts`, `tests/runtime-poc.test.mjs`. |

## Official conformance check: local verification (done)

Production build (`npm run build -w @accesschain/web`), served by the official `serve_site.mjs`, checked with
the official `conformance/check_site.mjs --local-site`:

- **At the repository root:** PASS on S1, M1–M5, L1, N1–N12, F1, P1, P3, P5, P6. Warnings/info only: S2 (plain
  `http`, expected on a local machine), P2 (real model request skipped, no key supplied), P4 (no irreversible
  action exists to ask about).
- **Under a GitHub Pages-style sub-path** (`/AccessChain/`, emulated with `scripts/pages-emulator.mjs`, which
  reproduces GitHub Pages' sub-path routing, CORS and 404-fallback behavior): the same checks pass.
- A custom 53-route check (`scripts/verify-deployment.mjs`) also passed: every route loads directly and
  survives a refresh under the sub-path, with no broken asset path and no failed request.
- Full results: `docs/evidence/conformance/`.

## Official conformance check: public verification (done, without a real model key)

Deployed by `.github/workflows/deploy.yml` from commit `85aabdd` to `https://sunji2468.github.io/AccessChain/`.
Checked with the official `conformance/check_site.mjs` from `cognizant-ai-labs/agentic-web` (commit `183e406`):

- **Result: PASS.** S1, S2 (HTTPS), M1–M5, L1, N1–N12, F1, R1, P1, P3, P5, P6 pass. P2 and P4 are INFO.
- **P2 (a real model accepts the page's request) is not confirmed.** No `CONFORMANCE_OTARI_API_KEY` was set, so
  the check skipped its one real model request. To close it:

  ```shell
  CONFORMANCE_OTARI_API_KEY=<a real Otari key, never committed> \
    node conformance/check_site.mjs https://sunji2468.github.io/AccessChain/
  ```

- `scripts/verify-deployment.mjs` against the public URL: 53 of 53 checks pass. Every route loads directly and
  after a refresh, header navigation and Back work, and the official runtime answers in demonstration mode.
  Deep links return HTTP 404 with the app's content, because GitHub Pages has no single-page-app fallback and
  the workflow publishes `index.html` as `404.html`.
- Full results: `docs/evidence/conformance/public-check-site.txt`, `public-routes.txt`, `public-routes.json`.

## Peer interoperability: local verification (done)

The demonstration peer (`peer-site/`) was served on a separate local origin and checked against the official
`check_partner.mjs` in both directions, plus Playwright tests covering consent-allow, consent-decline and
Escape-as-decline. These used a **stand-in HTTP mock of a model provider's API**, not a real language model, so
that the exact request body and headers could be asserted (key present, sent only to the provider's own host,
agent instructions attached). This is a real test of AccessChain's routing and consent code, but it is **not**
a real-model-execution result and is not described as one anywhere in this repository. Full results:
`docs/evidence/interoperability/`.

## Peer interoperability: public verification (pending)

**Not yet run.** It requires a second public HTTPS origin hosting `peer-site/`, which has not been set up. See
`docs/DEPLOYMENT.md` for the steps once such a host exists:

```shell
node vendor/agentify-website/scripts/check_partner.mjs https://<peer host>/visitor_desk --origin https://sunji2468.github.io
npm run peer:add -w @accesschain/web -- https://<peer host>/visitor_desk "Riverside Museum Visitor Desk (demonstration)"
```

## Not claimed

- A real model accepting the page's requests (P2), until the public check is run with a real Otari key.
- Public cross-site peer discovery and consent, until a second public host exists.
- That a real language model was exercised anywhere in this repository's testing. Every model-provider test in
  this repository used a stand-in HTTP mock, never a real provider endpoint.
- That a real model gives good answers. Only the routing and key handling are verified.
- Accuracy of any assessment in the real world. AccessBench checks the rules, not outcomes.
- Continuous or background monitoring of any journey or venue. Rechecks happen only when a visitor asks.
