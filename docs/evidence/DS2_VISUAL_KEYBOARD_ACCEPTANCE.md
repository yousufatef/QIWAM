# DS2 visual and keyboard acceptance

**Assessment date:** 8 December 2026  
**Status:** The required browser matrix passed in an isolated loopback environment. DS2 remains open for a physical touch/browser check and screen-reader spot checks.

## Scope reviewed

The existing Button, IconAction and FormField foundations, the checkout and Admin adoption points, RTL/LTR handling, and the requested browser scenarios were reviewed against the [component guidelines](../COMPONENT_GUIDELINES.md). The optional marker is now caller-localizable, and Arabic checkout supplies Arabic copy. A focused unit regression case covers this Arabic marker.

## Browser tooling investigation

- Microsoft Edge 158 and Google Chrome 158 are installed. Node 22 exposes the built-in WebSocket API, and `tests/search.browser.mjs` demonstrates the repository's CDP interaction pattern. No Playwright, Puppeteer or `ws` package is installed.
- The initial attempt documented below failed before CDP became available. A subsequent task-specific setup successfully started PostgreSQL on `127.0.0.1:55434`, seeded a fresh `qawam_demo_ds2` database, created a synthetic Owner, and ran the app on `127.0.0.1:3188`. Chrome 158 ran with a fresh profile and CDP bound to `127.0.0.1:9340`. A live PostgreSQL activity query confirmed the app session was `qawam_demo_ds2` on loopback.
- The app returned 27 synthetic catalog records. No existing PostgreSQL service/data directory, `.env.local` database target, Neon Development, Preview, or Production was used. No order was submitted; the browser exercised quote review only.
- An earlier Edge/Chrome launch attempt exited before CDP; an earlier fresh PostgreSQL initialization attempt also failed in its initial execution context. The later isolated setup succeeded, so those earlier failures no longer block the four-view matrix.

## Required browser matrix

| Scenario | Result |
| --- | --- |
| Arabic checkout at 390px | Passed. RTL direction, localized optional marker, five associated fields, required states and 375px document width within the 390px viewport. |
| English checkout at 390px | Passed. LTR direction, localized optional marker, five associated fields, required states and no horizontal overflow. |
| Arabic Admin catalog form at desktop | Passed at 1440px. RTL direction, two-column Product identity grid, associated required slug, Tab/Shift+Tab focus order and visible outline. |
| English Admin catalog form at desktop | Passed at 1440px. LTR direction, two-column Product identity grid, associated required slug, Tab/Shift+Tab focus order and visible outline. |
| Tab, Shift+Tab, Enter, Space, visible focus, and IconAction access | Passed. Enter and Space activated the search close `IconAction`; Tab/Shift+Tab moved between Admin form controls; focus outlines were visible. Escape closed the search dialog. |
| Label associations, required/optional, disabled/invalid, and RTL/LTR | Passed. Checkout label `for`/input IDs and `aria-describedby` references matched; required and localized optional markers rendered; held quote requests set fieldset controls and the loading Button disabled/busy; native validation focused the first required field. |
| Mobile/desktop overflow and RTL focus order | Passed for the requested viewports. Checkout at 390px had no document overflow; Admin at 1440px had no overflow. Arabic Admin Tab traversal followed the logical field order. |

Captured screenshots and the repeatable CDP runner are in [`docs/evidence/ds2-visual-keyboard/`](ds2-visual-keyboard/) and [`tests/ds2-acceptance.browser.mjs`](../../tests/ds2-acceptance.browser.mjs).

## Automated verification

TypeScript typecheck, ESLint, and production build passed. Vitest passed 85 tests across 16 files; 10 database-backed tests in 3 files were skipped. The build used `DATABASE_URL=postgresql://127.0.0.1:1/unreachable` for that process so it could not target the `.env.local` database. `git diff --check` passed after the evidence update.

## Exit requirement

The requested four-view browser matrix is complete. Before closing DS2 entirely, perform screen-reader spot checks and verify touch scrolling in a physical or non-headless device browser. Admin mobile-specific component acceptance remains part of the broader Phase 6/7 reviews.
