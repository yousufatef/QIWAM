# Admin sidebar reference adoption

**Assessment date:** 8 December 2026  
**Implementation status:** Applied in the shared Admin dashboard layout.  
**Browser acceptance:** Passed for wheel, keyboard, independent scrolling, locale, Profile, logout, responsive layout, and product identity grid checks. Touch scrolling remains unverified in headless Chrome.

## Reference decisions applied

- Removed the Admin top bar and moved its session controls into the shared sidebar.
- Kept the brand header and account controls outside the desktop navigation scroll area. The account menu contains Language, Profile, and Log Out; sign-out opens a native confirmation dialog with close, cancel, and confirm actions.
- Added a shared read-only Admin Profile page with the signed-in user's name, email, and role.
- Set the Product identity form to one column on mobile and two columns on large screens.
- Constrained the desktop shell and main workspace to the viewport. The navigation region scrolls vertically with its scrollbar hidden, while the main workspace scrolls independently.
- Preserved the existing compact mobile pattern: sticky sidebar header, horizontally scrollable navigation, and document scrolling for page content.
- Preserved the approved palette, Owner/Staff route filtering, persisted locale, and Arabic RTL / English LTR root direction.

The sidebar structure follows the supplied dashboard reference. The account menu and sign-out dialog adopt the supplied patterns. The Profile action leads to a shared, read-only account details page.

## Verification

- TypeScript typecheck passed.
- ESLint passed.
- Production build passed with `DATABASE_URL` overridden for that process to an unreachable loopback address, so the build could not target Neon.
- `git diff --check` passed.
- The requested scenarios ran against a fresh loopback-only PostgreSQL cluster on `127.0.0.1:55433`, a synthetic demo catalog, a disposable Owner account, and a local app on `127.0.0.1:3187`. The existing PostgreSQL service, port-3000 app, Neon, and Production were not used.
- At 1280×540, the sidebar was 540px high, its nav had 540px of content in a 299px viewport, and both Firefox/WebKit scrollbar styles were hidden. Wheel scrolling moved the sidebar without moving the workspace; workspace scrolling moved the content without moving the sidebar. Tab reached the last nav link, scrolled it into view, and showed a solid 3px focus outline.
- At 390×844, English and Arabic both had a 390px document width with no horizontal page overflow. RTL direction, sticky mobile shell, horizontal nav overflow, no nested vertical sidebar scroller, and visible bottom controls were confirmed. Locale changes persisted and refreshed server-rendered page copy.
- Logout close, cancel, and confirm were exercised. Confirm returned to Admin login.
- The account menu displayed Language, Profile, and Log Out. Profile rendered three read-only account fields. Product identity used one column at 390px and two columns at 1440px.
- CDP touch-scroll gestures did not move either the desktop vertical nav or mobile horizontal nav in headless Chrome. Touch scrolling still needs a physical touch browser or a non-headless device session.
- TypeScript typecheck, ESLint, production build (with an unreachable loopback `DATABASE_URL` override), and `git diff --check` passed. No remote database was accessed.
- The test app, isolated Chrome profile, and temporary PostgreSQL cluster were stopped after capture. The isolated data directory is retained under `%TEMP%` for review; its generated Owner password file was removed.

Screenshots and the repeatable CDP script are in [`docs/evidence/admin-sidebar/`](admin-sidebar/) and [`tests/admin-sidebar.browser.mjs`](../../tests/admin-sidebar.browser.mjs):

- `desktop-en.png` and `desktop-ar.png` at 1440×900.
- `mobile-en.png` and `mobile-ar.png` at 390×844.
- `logout-confirmation-en.png` shows the native confirmation dialog.
- `account-menu-en.png` shows the account actions and nested language control.

## Remaining browser acceptance

Verify sidebar touch scrolling on a physical or non-headless touch browser. The automated CDP coverage is repeatable with the disposable loopback setup described in [`docs/A12_BROWSER_VERIFICATION.md`](../A12_BROWSER_VERIFICATION.md); the screenshots above document the completed checks.
