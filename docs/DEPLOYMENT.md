# Deployment

AccessChain is a static site. There is no server, database or account system. Everything runs in the visitor's browser.

## GitHub Pages (configured)

`.github/workflows/deploy.yml` runs the tests and then publishes `apps/web/dist` on every push to `main`.

One step has to be done by the repository owner, because it needs admin rights:

1. In the repository, open **Settings, Pages** and set **Source** to **GitHub Actions**.
2. Push to `main`, or run the workflow by hand from the **Actions** tab.
3. The site is then at `https://<owner>.github.io/<repository>/` (for this repository, `https://sunji2468.github.io/AccessChain/`).

The workflow builds with `VITE_BASE=/<repository>/`, copies `index.html` to `404.html` so deep links work, and sends HTTPS and CORS headers (`Access-Control-Allow-Origin: *`) on every file, as other agent sites need to read the manifest and network files.

## Build by hand

```shell
npm ci
npm run build -w @accesschain/web                       # site at /
VITE_BASE=/AccessChain/ npm run build -w @accesschain/web   # site under a sub-path
```

Any static host works if it serves `apps/web/dist`, answers unknown paths with `index.html`, and sends `Access-Control-Allow-Origin: *` on `agent-manifest.json`, `links.json`, `*.network.json` and `.well-known/*`. `vendor/agentify-website/scripts/serve_site.mjs` does this locally.

## Official conformance check

The challenge's checker lives in `cognizant-ai-labs/agentic-web` (`conformance/check_site.mjs`). From a clone of that repository:

```shell
# Local, against the production build served by the official server
node vendor/agentify-website/scripts/serve_site.mjs apps/web/dist --port 8080     # in this repository
node conformance/check_site.mjs http://127.0.0.1:8080/ --local-site

# Public, once the site is live (this also checks HTTPS)
CONFORMANCE_OTARI_API_KEY=<your key> node conformance/check_site.mjs https://sunji2468.github.io/AccessChain/
```

Without `CONFORMANCE_OTARI_API_KEY` the check skips its one real model request (P2).

## Hosting an independent peer site

`peer-site/` is a second, independent agent site (a demonstration venue desk with invented facts). Host that folder on any other origin, for example a second repository's GitHub Pages, then connect AccessChain to it:

```shell
npm run peer:build                                # rebuild the peer's network file
node vendor/agentify-website/scripts/check_partner.mjs https://<peer host>/visitor_desk --origin https://sunji2468.github.io
npm run peer:add -w @accesschain/web -- https://<peer host>/visitor_desk "Riverside Museum Visitor Desk (demonstration)"
npm run agent:build -w @accesschain/web
```

The published AccessChain files call no partner until `peer:add` is run. A partner must use https, except on this computer. Visitors see a consent card before any contact.
