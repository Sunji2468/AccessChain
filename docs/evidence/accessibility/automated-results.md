# Automated accessibility results

Source: Playwright run recorded in `../tests/playwright-summary.json`. Axe-core rules: WCAG 2.0 A and AA, 2.1 A and AA, 2.2 AA.

## axe-core scans

| Test | Result |
| --- | --- |
| axe: / in light theme (`a11y.spec.ts`) | passed |
| axe: /home in light theme (`a11y.spec.ts`) | passed |
| axe: /plan in light theme (`a11y.spec.ts`) | passed |
| axe: /explore in light theme (`a11y.spec.ts`) | passed |
| axe: /developers in light theme (`a11y.spec.ts`) | passed |
| axe: /settings in light theme (`a11y.spec.ts`) | passed |
| axe: /journeys in light theme (`a11y.spec.ts`) | passed |
| axe: /saved in light theme (`a11y.spec.ts`) | passed |
| axe: / in dark theme (`a11y.spec.ts`) | passed |
| axe: /home in dark theme (`a11y.spec.ts`) | passed |
| axe: /plan in dark theme (`a11y.spec.ts`) | passed |
| axe: /explore in dark theme (`a11y.spec.ts`) | passed |
| axe: /developers in dark theme (`a11y.spec.ts`) | passed |
| axe: /settings in dark theme (`a11y.spec.ts`) | passed |
| axe: /journeys in dark theme (`a11y.spec.ts`) | passed |
| axe: /saved in dark theme (`a11y.spec.ts`) | passed |
| axe: landing demo with outage and the Ari panel open (`a11y.spec.ts`) | passed |
| axe: the model settings panel (`byok.spec.ts`) | passed |
| axe: entrance page in light theme (`entrance-page.spec.ts`) | passed |
| axe: entrance page in dark theme (`entrance-page.spec.ts`) | passed |
| axe: entrance explorer in light theme (`entrances.spec.ts`) | passed |
| axe: entrance explorer in dark theme (`entrances.spec.ts`) | passed |
| axe: explore with an open sheet in light theme (`explore.spec.ts`) | passed |
| axe: explore with an open sheet in dark theme (`explore.spec.ts`) | passed |
| preferences page passes axe in both themes and has no horizontal scroll at 320px (`preferences.spec.ts`) | passed |
| axe: results and evidence pages in light theme (`results.spec.ts`) | passed |
| axe: results and evidence pages in dark theme (`results.spec.ts`) | passed |
| axe: saved journeys with a change history in light theme (`saved.spec.ts`) | passed |
| axe: saved journeys with a change history in dark theme (`saved.spec.ts`) | passed |

## Keyboard checks

| Test | Result |
| --- | --- |
| the skip link is the first stop and moves focus to the main content | passed |
| every stop in the header and the first page controls shows a visible focus indicator | passed |
| Ask Ari opens by keyboard, keeps focus inside, closes with Escape and returns focus | passed |
| Explore can be used by keyboard: choose a place, read its entrances, open the entrance page | passed |
| the planner can be completed and submitted without a pointer | passed |
| the consent dialog for another site is reachable and answerable by keyboard | passed |
