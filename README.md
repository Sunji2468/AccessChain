# AccessChain

Your destination is accessible. Is your journey?

AccessChain assesses whether every essential segment of a journey is accessible according to available evidence.
Work in progress for the Open Agentic Web Challenge 2027. Documentation is added as each task is verified.

## Status

- Runtime proof of concept: the published network runs on the official browser runtime. See `apps/web/tests/` and `apps/web/e2e/`.

## Develop

```shell
npm install
npm run agent:build -w @accesschain/web   # rebuild the published network files
npm test -w @accesschain/web              # Node tests against the real runtime
npm run dev -w @accesschain/web           # http://127.0.0.1:5173/agent-console.html
```

## License

Original AccessChain code, documentation and the entrance-level accessibility schema proposal are licensed under the Apache License 2.0 (see `LICENSE` and `NOTICE`). Third-party components keep their own licenses: see `NOTICE`, `THIRD_PARTY_NOTICES.md` and `apps/web/public/licenses/`.

## Roadmap

See `ROADMAP.md` for what is done, what is missing and the order of work.
