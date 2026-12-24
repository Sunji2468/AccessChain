# AccessChain: architecture

AccessChain is a static, client-only site. There is no server, database or account system; every computation
shown in this diagram runs in the visitor's browser.

```mermaid
flowchart TB
    subgraph Browser["Visitor's browser"]
        UI["React app (apps/web)<br/>Landing, Explore, Plan, Results,<br/>Entrance pages, Saved, Preferences"]
        Engine["@accesschain/core<br/>deterministic rules engine<br/>(journey + entrance assessment)"]
        Runtime["Official nsDeploy browser runtime<br/>(vendored, unmodified)<br/>runs the agent graph in-page"]
        Agents["accesschain_journey network<br/>journey_coordinator -> entrance_agent, evidence_agent"]
        Consent["PeerConsent dialog<br/>(names the other origin and purpose, asks every time)"]
        Model["Bring-your-own-key model settings<br/>(key held in this tab/browser storage only)"]

        UI -->|"draft request"| Engine
        Engine -->|"condition: supported / barrier / unverified"| UI
        UI -->|"Ask Ari"| Runtime
        Runtime --> Agents
        Agents -->|"grounded tool calls, e.g. website_get_venue_entrances"| Engine
        Agents -->|"model calls"| Model
        Agents -->|"contact another site?"| Consent
    end

    subgraph Static["Static files served from this origin"]
        Manifest["agent-manifest.json, .well-known/nsdeploy*.json"]
        Network["accesschain_journey.network.json"]
        Links["links.json"]
        Fixtures["data/fixtures/*.json<br/>saved MTA + venue + OSM evidence"]
        Bench["accessbench.json"]
    end

    Runtime -->|"reads at startup"| Manifest
    Runtime -->|"reads at startup"| Network
    UI -->|"reads"| Fixtures
    UI -->|"reads"| Bench

    subgraph Providers["Visitor-chosen model provider (only with the visitor's own key)"]
        P1["Otari (US/EU) / OpenAI / Anthropic /<br/>Google AI Studio / Groq / OpenRouter"]
    end
    Model -->|"key attached only to requests to the chosen provider"| P1

    subgraph Peer["Independently hosted demonstration peer (peer-site/, separate origin)"]
        PeerManifest["agent-manifest.json + visitor_desk.network.json"]
        PeerAgent["visitor_desk agent<br/>(demonstration venue, invented facts)"]
    end
    Consent -->|"only after the visitor clicks Allow"| PeerManifest
    PeerManifest --> PeerAgent

    subgraph Sources["Real evidence sources (captured ahead of time, not scraped live per request)"]
        MTA["MTA: ADA station flags, elevator/escalator<br/>inventory + outage feed, GTFS"]
        Venue["Venue pages/maps: entrance records for the<br/>supported New York City venues"]
        OSM["OpenStreetMap entrance nodes + map tiles"]
    end
    Fixtures -.->|"captured by apps/web/scripts/capture-fixtures.mjs"| MTA
    Fixtures -.-> Venue
    Fixtures -.-> OSM
```

## Key properties

- **Journey and entrance results never come from a language model.** They come from `@accesschain/core`, a
  deterministic rules engine (see `docs/evidence/accessbench/METHODOLOGY.md`). A model is used only for the
  optional conversational "Ask Ari" layer, which calls the same engine through grounded tools
  (`website_get_venue_entrances`, `website_list_supported_locations`, `website_propose_journey_request`) rather
  than answering from its own knowledge.
- **No server.** The React app, the engine, and the vendored agent runtime all run in the browser. Deployment is
  static file hosting (GitHub Pages, per `.github/workflows/deploy.yml`).
- **Evidence is captured ahead of time, not fetched live per request**, with one exception: the MTA equipment
  outage feed can be re-read live from the browser on demand ("recheck" actions in Results and Saved). A saved
  snapshot is always labeled with its capture time and never presented as live.
- **A visitor's model key never reaches an AccessChain server, because there is no server.** It is attached only
  to requests sent to the provider the visitor selected in model settings (`apps/web/src/agent/providers.ts`),
  and is stored only if the visitor explicitly opts in to remembering it.
- **Contacting another site needs the visitor's explicit, per-request consent**, shown by `PeerConsent.tsx` as a
  dialog naming the other site's origin and stated purpose before any request leaves the browser.
