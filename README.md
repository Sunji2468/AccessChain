# AccessChain

Your destination is accessible. Is your journey?

AccessChain assesses whether every essential segment of a journey is accessible according to available evidence.
Work in progress for the Open Agentic Web Challenge 2027. Documentation is added as each task is verified.

## What it does

- **Explore** places on a map, with each entrance's documented accessibility.
- **Plan** a journey with your needs, and see a timeline of what is supported, blocked or unknown, with the evidence behind each step.
- **Entrance pages** show hours, closures, doors, assistance and the final approach for each entrance, with sources.
- **Saved journeys** keep their evidence so you can reassess later. Nothing is watched in the background.
- **Ari** is an optional assistant that runs the AccessChain agent network in your browser. Bring your own model key to use a language model. Journey results never come from a model.

## Status

See `ROADMAP.md` for what exists and what does not, and `docs/SPEC_COMPLIANCE.md` for the challenge specification. Latest official conformance check: PASS locally on the production build. Not yet deployed or checked on a public HTTPS URL.

## Develop

```shell
npm install
npm run dev -w @accesschain/web             # http://127.0.0.1:5173
npm test                                    # core engine, AccessBench, app and runtime tests
npm run test:e2e -w @accesschain/web        # browser tests (Playwright, includes axe)
npm run bench -w @accesschain/core          # AccessBench: writes docs/accessbench/results.json
npm run agent:build -w @accesschain/web     # rebuild the published network from its HOCON source
npm run peer:serve                          # the demonstration peer site on :5180
```

See `docs/DEPLOYMENT.md` for deployment, the official conformance check and hosting a peer, and `DATA_SOURCES.md` for where the data comes from.

## License

Original AccessChain code, documentation and the entrance-level accessibility schema proposal are licensed under the Apache License 2.0 (see `LICENSE` and `NOTICE`). Third-party components keep their own licenses: see `NOTICE`, `THIRD_PARTY_NOTICES.md` and `apps/web/public/licenses/`.

## Roadmap

See `ROADMAP.md` for what is done, what is missing and the order of work.
