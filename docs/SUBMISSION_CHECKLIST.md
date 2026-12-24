# Submission readiness checklist

Status as of the last verification run on `main`. Checked items have evidence linked and were re-run to
confirm, not carried over from memory. Unchecked items name exactly what is missing and who can close it.

## Build and tests

- [x] Typecheck clean across the monorepo — `docs/evidence/tests/typecheck.txt`
- [x] Core engine + AccessBench: 207/207 — `docs/evidence/tests/core-vitest.txt`
- [x] App unit tests: 44/44 — `docs/evidence/tests/app-unit-vitest.txt`
- [x] Runtime Node tests: 11/11 — `docs/evidence/tests/runtime-node-tests.txt`
- [x] Full Playwright suite: 108/108, 0 flaky — `docs/evidence/tests/playwright-summary.json`
- [x] Production build succeeds, both at the repository root and under a `/AccessChain/` sub-path
- [x] Secret scan of HEAD and full git history: clean — `docs/evidence/tests/secret-scan.txt`

## Accessibility

- [x] axe-core (WCAG 2.0/2.1 A+AA, 2.2 AA) across pages and both themes: 0 violations — `docs/evidence/accessibility/automated-results.md`
- [x] Keyboard-only tests: skip link, header tab order with visible focus, Ask Ari dialog focus trap/Escape/return, Explore to entrance page by keyboard, planner submission by keyboard, peer consent dialog by keyboard — `apps/web/e2e/keyboard.spec.ts`, same results file
- [ ] Manual screen-reader pass (VoiceOver/NVDA) by a human — not run in this environment (no screen reader available here); automated axe + keyboard checks are the substitute evidence

## Licensing

- [x] `LICENSE` (Apache-2.0) at the repository root
- [x] `NOTICE` and `THIRD_PARTY_NOTICES.md` present, regenerated with `node scripts/gen-third-party.mjs`
- [x] Font licenses in `apps/web/public/licenses/`
- [x] Photo credits in `PHOTO_CREDITS.md`, with license and source shown in the app next to each photo

## AccessBench

- [x] 107 cases, 107 passing, methodology documented — `docs/evidence/accessbench/`
- [x] Explicitly scoped as a rules-consistency check, not a real-world accuracy claim

## Deployment

- [x] `.github/workflows/deploy.yml`: test, build, then deploy to GitHub Pages, with a secret scan gating the job
- [x] Deployment guide — `docs/DEPLOYMENT.md`
- [ ] **GitHub Pages enabled.** Requires repository Settings → Pages → Source → GitHub Actions. Needs repository
      admin access this agent does not have. `https://sunji2468.github.io/AccessChain/` currently returns 404.

## Official conformance

- [x] Local run, production build at the repository root: PASS — `docs/evidence/conformance/local-production-build-root.txt`
- [x] Local run, production build under a Pages-style sub-path (emulated): PASS — `docs/evidence/conformance/local-pages-emulation-subpath.txt`
- [x] Custom 53-route deployment check (direct load + refresh for every route, under the sub-path) — `docs/evidence/conformance/local-pages-emulation-routes.txt`
- [ ] **Public run with a real Otari key (P2) and over HTTPS (S2).** Blocked on GitHub Pages being enabled. Once
      live: `CONFORMANCE_OTARI_API_KEY=<key> node conformance/check_site.mjs https://sunji2468.github.io/AccessChain/`

## Peer interoperability

- [x] Independent demonstration peer built (`peer-site/`), passes the official file check on its own local origin — `docs/evidence/interoperability/local-peer-site-file-check.txt`
- [x] Local cross-origin check in both directions against a stand-in provider mock, plus Playwright consent-allow/decline/Escape coverage — `docs/evidence/interoperability/`
- [ ] **Public cross-site check.** Requires a second public HTTPS host for `peer-site/`. Not set up.

## Evidence package

- [x] Official conformance results (local) — `docs/evidence/conformance/`
- [x] Interoperability results (local) — `docs/evidence/interoperability/`
- [x] AccessBench results and methodology — `docs/evidence/accessbench/`
- [x] Automated test results — `docs/evidence/tests/`
- [x] Accessibility test results — `docs/evidence/accessibility/`
- [x] Real-browser screenshots, desktop and mobile, 10 views — `docs/evidence/screenshots/`
- [x] Architecture diagram — `docs/evidence/ARCHITECTURE.md`
- [x] Two-minute demo walkthrough script — `docs/evidence/demo/WALKTHROUGH.md`

## Owner actions still required to close out the remaining items

1. Enable GitHub Pages (Settings → Pages → Source → GitHub Actions), then push or re-run the `deploy` workflow.
2. Once the site is live, run the public conformance check with a real `CONFORMANCE_OTARI_API_KEY` and record the
   output in `docs/evidence/conformance/`.
3. Host `peer-site/` on a second public HTTPS origin, run `check_partner.mjs` publicly in both directions, and
   record the output in `docs/evidence/interoperability/`.
4. Optional: a human manual screen-reader pass, to complement the automated axe/keyboard evidence.
