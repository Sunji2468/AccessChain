# Vendored official tooling

`vendor/agentify-website/` is an unmodified copy of `skills/agentify-website/` from
https://github.com/cognizant-ai-labs/agentic-web at commit
`287d599e180256b79786e30e5a435ef6de88050e` (2026-12-23).

- `runtime/` is the official nsDeploy browser runtime (Apache-2.0, see `runtime/LICENSE.txt`),
  as patched by the agentic-web authors (see `runtime/README.md`). The skill instructs sites to copy it
  unchanged. AccessChain never edits these files. `apps/web` copies them into its public output at build time.
- `scripts/` holds the official `build_network.mjs`, `serve_site.mjs` and `check_partner.mjs`.
- `templates/` holds the official starting templates (the bridge templates are used by the build).
- `templates/tests` is omitted. Everything else is as published.

To update, re-copy the folder from a newer commit and update the hash above.
