# Compliance with the Minimum Viable Specification for a Worldwide Agentic Web

Source: `docs/worldwide_agentic_web_mvp_spec.md` in `cognizant-ai-labs/agentic-web`. Status words: **Met** means implemented and verified by a named test or check. **Partly** means some of it works. **Not met** means it is not built. Nothing is marked Met without evidence.

| Spec | Requirement | Status | Evidence |
| --- | --- | --- | --- |
| §2.1 | A portable multi-agent network with a front agent, named agents and instructions | Met | `public/accesschain_journey.hocon` builds `accesschain_journey.network.json` (3 agents). `npm run agent:check`. |
| §2.2 | Data-only network, no coded tools without a bundle | Met | Official check N3, N4, N12. |
| §3.1 | A runtime usable from a normal web page that runs the published graph in JavaScript | Met | The unmodified official runtime (`vendor/agentify-website/runtime`) runs the network in the page. Official check P1. |
| §3.1 | Validate arguments and show the user the destination before a write or irreversible operation | Met, not exercised | Every AccessChain action is a read. The runtime asks before any irreversible action. Official check P4 reports none to ask about. |
| §3.2 | Contacting a peer site names its origin and purpose and needs the user's approval each time | Met | `PeerConsent` dialog. `e2e/peer.spec.ts` (allow, decline, Escape). Official check P5 passes with a partner configured. |
| §3.2 | Peer sites are independently hosted | Partly | `peer-site/` runs on a separate origin and is tested locally (`e2e/peer.spec.ts`, `npm run peer:check`). No second public host exists yet. |
| §3.3 | Public files: manifest, network file, `links.json` with CORS | Met | Official check M1 to M5, L1, N1, N2. |
| §3.3 | HTTPS | Not yet verified | Needs the public deployment. Official check S2 is a warning locally. |
| §3.4 | Browser origin requirements | Met | Static site, no cookies, CORS on public files. |
| §4 | Pluggable inference: a default router and bring-your-own-key | Met | Default is the labeled browser demonstration planner. A visitor's key (Otari, OpenAI, Anthropic, Google, Groq, OpenRouter) runs the network on their model. `e2e/byok.spec.ts`. Official check P1, P6. |
| §4 | The key stays in the browser and goes only to the selected router | Met | `e2e/byok.spec.ts` records every request. Official check P6. The key is stored only if the visitor ticks "Remember". |
| §4 | The real model accepts the page's requests | Not verified | Official check P2 needs `CONFORMANCE_OTARI_API_KEY`. Tested only against a stand-in provider. |
| §5 | Consent, privacy and safety | Met | No account, no server, no analytics. Journey rules are deterministic and never delegated to a model. Entrance statements about a whole building never count for one entrance. |
| §6 | Run the network, call an internal agent and a grounded capability | Met | Official check P1, P3. `e2e/agent-runtime.spec.ts`, `tests/runtime-poc.test.mjs`. |

## Latest official check

Production build served by `serve_site.mjs`, checked with `conformance/check_site.mjs --local-site`: **PASS** on S1, M1 to M5, L1, N1 to N12, F1, P1, P3, P5, P6. Warnings and info: S2 (http on this computer), P2 (real request skipped, no key), P4 (no irreversible action). The same check with the demonstration peer added also passes P5.

## Not claimed

- Conformance on the public URL, until it is deployed and checked there.
- That a real model gives good answers. Only the routing and key handling are verified.
- Accuracy of any assessment in the real world. AccessBench checks the rules, not outcomes.
