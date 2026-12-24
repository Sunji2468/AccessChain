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
