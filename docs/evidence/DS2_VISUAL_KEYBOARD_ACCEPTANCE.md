# DS2 visual and keyboard acceptance

**Assessment date:** 8 December 2026  
**Status:** Blocked; DS2 remains open.

## Scope reviewed

The existing Button, IconAction and FormField foundations, the checkout and Admin adoption points, RTL/LTR handling, and the requested browser scenarios were reviewed against the [component guidelines](../COMPONENT_GUIDELINES.md). The optional marker is now caller-localizable, and Arabic checkout supplies Arabic copy. A focused unit regression case covers this Arabic marker.

## Browser tooling investigation

- Microsoft Edge 158 and Google Chrome 158 are installed. Node 22 exposes the built-in WebSocket API, and `tests/search.browser.mjs` demonstrates the repository's CDP interaction pattern. No Playwright, Puppeteer or `ws` package is installed.
- A headless launch of each browser with a fresh task-specific profile and loopback-only CDP port was attempted. Both browser processes exited before the expected listener became available. No browser session or application page was controlled.
- Docker is installed, but its daemon is not running. No PostgreSQL listener was available on the checked local ports. PostgreSQL 18 executables are installed; the existing local runbook records that fresh `initdb` failed in this execution context because Windows token creation returned errors 87 and 3, and explicitly says not to retry there. No local database was created or started for this assessment.
- No app server, migration, seed or database write was run. Next.js reports loading `.env.local` during `next build`; for the successful build, the process-scoped `DATABASE_URL` was explicitly overridden to the unreachable loopback address `127.0.0.1:1`, so the build could not target Neon or another remote database. Neon Development, Preview and Production were not accessed.

## Required browser matrix

| Scenario | Result |
| --- | --- |
| Arabic checkout at 390px | Not run; no isolated app server/browser session. |
| English checkout at 390px | Not run; no isolated app server/browser session. |
| Arabic Admin catalog form at desktop | Not run; no isolated app server or authenticated synthetic account. |
| English Admin catalog form at desktop | Not run; no isolated app server or authenticated synthetic account. |
| Tab, Shift+Tab, Enter, Space, visible focus, and IconAction access | Not run in a browser. Existing source and contract tests do not establish browser keyboard acceptance. |
| Label associations, required/optional, disabled/invalid, and RTL/LTR | Source and contract tests cover representative markup; requested browser inspection remains unverified. |
| Mobile/desktop overflow and RTL focus order | Not measured in this assessment. |

No screenshots were captured. Existing Admin localization screenshots are prior DS3 evidence and do not cover this DS2 matrix.

## Automated verification

TypeScript typecheck and ESLint passed. Vitest passed 85 tests across 16 files; 10 database-backed tests in 3 files were skipped. The production build passed with the loopback-only `DATABASE_URL` override described above. `git diff --check` passed. These checks do not replace the missing browser acceptance.

## Exit requirement

Resume only when an approved execution context can start a fresh loopback-only PostgreSQL database and an isolated browser with working local CDP (or an equivalent browser automation runner). Use synthetic products and accounts, capture the four requested views, execute the keyboard and state matrix, inspect page overflow, and record the actual screenshots and outcomes. Do not mark DS2 complete before that evidence exists.
