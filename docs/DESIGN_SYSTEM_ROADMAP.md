# QAWAM Design System Adoption Roadmap

**Status:** Phase 1 was accepted on 7 December 2026 after source, browser geometry, baseline comparison, and automated checks. Phase 2 is in progress: repository inventory and contracts are recorded; the first Button/IconAction implementation slice is adopted in representative Admin and Storefront flows. Follow-up visual and device checks remain separate.

## Phase 0 — Decisions and baseline

**Status: Decisions complete.** Preserve the existing palette and support full Admin Arabic/RTL and English/LTR. A current local English desktop and Arabic phone capture were inspected; authenticated Admin and tablet baselines remain unavailable.

- **Scope:** Confirm canonical logo-color policy, distinguish UI action colors from brand colors, confirm light-only scope, Admin localization scope, and target browser/device matrix.
- **Affected areas:** `public/brand/*.svg`, `config/site.ts`, Admin locale/navigation, approved-media guidance.
- **Dependencies:** Brand owner and product decisions; repository audit is complete.
- **Acceptance criteria:** Decisions are recorded; approved logo assets and exact color roles are identified; existing Owner/Staff behavior and business rules are explicitly protected.
- **Verification:** Review source and asset values; capture baseline Storefront English/Arabic and Admin Owner/Staff at compact phone, larger phone, tablet and desktop. Include keyboard and RTL behavior. No production claim from local captures.

## Phase 1 — Tokens and foundations

**Status: Accepted — 7 December 2026.** Semantic aliases, type/space/radius/elevation/layout/motion/focus/control tokens and Sass breakpoint variables are present in `styles/tokens.scss`. Existing values and breakpoints were kept. Common globals and selected Admin/Storefront styles now use semantic tokens. Browser measurements at Arabic/English 390px, Arabic 768px, and Arabic/English desktop found no document-level horizontal overflow. The only elements beyond the mobile viewport are department links inside the intentionally horizontally scrollable `.store-nav`. The exact pre-Phase-1 baseline (`af76dd6`) has the same measured widths and link positions; no Phase 1 overflow regression was detected. Pointer-wheel scrolling and keyboard access/focus were verified in RTL. Headless touch scrolling and a populated 390px Arabic visual comparison could not be confirmed; see follow-up checks below. Automated checks pass. These remaining environment/device checks do not block Phase 1 acceptance.

- **Scope:** Add semantic aliases for approved existing colors, type roles, spacing steps, radius/elevation roles, named containers and agreed responsive breakpoints. Remove duplicate hardcoded styles only when they map to a confirmed role.
- **Affected files:** `styles/tokens.scss`, `styles/globals.scss`, `styles/storefront.scss`, `styles/admin.scss`, `styles/commerce.scss`.
- **Dependencies:** Phase 0 approval. Preserve current computed appearance in the first pass; do not retune the palette without explicit approval.
- **Acceptance criteria:** Token names describe purpose rather than hue alone; Storefront/Admin share the common primitives; deliberate surface-specific exceptions remain documented; contrast pairs are recorded.
- **Verification:** Compile Sass through the existing production build; compare screenshots at the baseline viewports; run a contrast audit for normal/large text, controls, focus and status states in English and Arabic.

## Phase 2 — Shared primitives and component rules

**Status: In progress.** The inventory and contracts are recorded in `COMPONENT_GUIDELINES.md`. Button and FormField foundations have contract tests and limited Admin/Storefront adoption. The optional marker accepts localized text and Arabic checkout supplies Arabic copy. The four-view browser matrix now passes for checkout and Admin catalog forms in English/Arabic, including keyboard, field state, focus and overflow checks. Physical touch and screen-reader checks remain open; outcomes and screenshots are recorded in [`docs/evidence/DS2_VISUAL_KEYBOARD_ACCEPTANCE.md`](evidence/DS2_VISUAL_KEYBOARD_ACCEPTANCE.md).

- **Scope:** Align button hierarchy, field/error treatment, badges, panels, state containers, native dialogs, table wrappers and icon actions with the approved tokens. Add abstraction only where repeated behavior requires it.
- **Affected files:** `styles/globals.scss`, `components/store/icons.tsx`, shared field/action components under `components/admin`, Storefront/Admin state components.
- **Dependencies:** Phase 1. Keep native controls and existing `IconAction` unless a concrete gap remains.
- **Acceptance criteria:** Common interactive states are visually defined; accessible names, visible labels, focus, selected, disabled, busy and error states remain clear; no new icon/UI dependency is introduced absent an evidenced need.
- **Verification:** Contract tests and source-level typecheck/lint/build/full test results are tracked per slice. Browser screenshots in English/Arabic, keyboard-only traversal, screen-reader spot checks, and mobile/device checks remain required before visual acceptance.

## Phase 3 — Storefront shell and navigation

- **Scope:** Adopt shared tokens in header, locale switch, search entry, department navigation, footer and page containers. Review department tile marks and responsive nav fit.
- **Affected files:** `components/store/chrome.tsx`, `components/store/home.tsx`, `styles/globals.scss`, `styles/storefront.scss`.
- **Dependencies:** Phases 1–2 and approved logo color policy.
- **Acceptance criteria:** Consistent wordmark treatment and header spacing; clear active/focus states; all navigation is reachable at 320px, 390px, tablet and desktop; RTL order/direction is correct.
- **Verification:** Browser screenshots and keyboard/touch interaction in English and Arabic at target viewports; verify no horizontal page overflow.

## Phase 4 — Product discovery and details

- **Scope:** Apply product card, image, badge, filter/search, variant and comparison standards to complete data states, including long bilingual names, unavailable SKUs and verified compliance details.
- **Affected files:** `components/store/catalog.tsx`, `catalog-directory.tsx`, `filters.tsx`, `product-card.tsx`, `product-card-media.tsx`, `product-gallery.tsx`, `product-purchase.tsx`, `compare-controls.tsx`, related route pages and `styles/storefront.scss`.
- **Dependencies:** Phase 3; representative owner-approved content and media for visual acceptance. Synthetic demo records can support layout checks only.
- **Acceptance criteria:** Buying-critical SKU, pack, price and eligibility information has stable hierarchy; product images preserve intended crop; filters and compare remain usable in both scripts and layouts; approved Health & Wellness status/evidence rules remain unchanged.
- **Verification:** Product listing/detail/compare matrix in English and Arabic, available/unavailable and preview/approved states, mobile/tablet/desktop, keyboard, zoom and reduced motion.

## Phase 5 — Bag, checkout and customer states

- **Scope:** Apply tokens and component standards to bag/drawer, checkout, tracking, order summary, empty/error/loading/success states and delivery feedback.
- **Affected files:** `components/store/bag.tsx`, `checkout.tsx`, `tracking.tsx`, `order-summary.tsx`, `delivery-estimate.tsx`, route loading/error components, `styles/commerce.scss` and relevant `storefront.scss` rules.
- **Dependencies:** Phase 2, then Phase 4 for selected-SKU consistency.
- **Acceptance criteria:** State changes and errors are clear without color alone; field values persist on failure; dialog focus and mobile safe-area behavior work; commerce behavior and API contracts are unchanged.
- **Verification:** Isolated test environment and browser scenarios for empty/loaded/error/busy/success flows in English and Arabic, including keyboard, small phone and tablet. No production orders for visual verification.

## Phase 6 — Admin shell and reusable controls

- **Progress:** Admin locale is persisted in a same-site cookie and sets initial root `lang`/`dir`. Code localization covers the current route set. The authenticated Owner route sweep, representative Staff permission checks, Dashboard desktop/mobile screenshots in both locales, catalog/form, verification, order/dialog, login and denial-page captures are recorded. The shared Admin layout removes the top bar, anchors language and sign-out controls in the sidebar, and gives desktop navigation and content independent scroll regions; the supplied sidebar and sign-out references are adopted. The new reference acceptance run verified wheel/keyboard scrolling, independent content scrolling, both locales, logout, mobile overflow and screenshots in an isolated local Owner session. Touch scrolling remains unverified because headless CDP touch gestures did not move the native scroller; see the [sidebar reference acceptance record](evidence/ADMIN_SIDEBAR_REFERENCE_ACCEPTANCE.md). Runtime crash recovery and long validation-error layout remain tracked separately; see the [route-by-route Admin localization audit](ADMIN_LOCALIZATION_AUDIT.md).
- **Scope:** Apply approved tokens to Admin navigation, role/session controls, page headings, overview metrics, panels, chips, feedback, list controls and table scrolling. Resolve responsive nav/table issues only from current captures.
- **Affected files:** `app/admin/(dashboard)/layout.tsx`, `components/admin/navigation.tsx`, `components/admin/records.tsx`, `styles/admin.scss`, shared global primitives.
- **Dependencies:** Phases 1–2; decision on Admin localization and current Owner/Staff test accounts.
- **Acceptance criteria:** Owner and Staff see the same permitted actions and routes as before; phone navigation clearly exposes or indicates destinations; tables have an operable narrow-screen strategy; statuses have stable text labels.
- **Verification:** Current browser captures for Owner and Staff at 320/390px, tablet and desktop; keyboard and role checks; confirm no retired supplier-sourcing UI is treated as current.

## Phase 7 — Admin forms and management screens

- **Scope:** Align product/variant editors, evidence review, taxonomy/brand screens, inventory, promotions, delivery settings and order management forms/tables.
- **Affected files:** `components/admin/catalog.tsx`, `fields.tsx`, `records.tsx`, `commerce-settings.tsx`, `order-actions.tsx`, Admin route modules and `styles/admin.scss`.
- **Dependencies:** Phase 6; synthetic Owner/Staff accounts and test-only data. Compliance review rules remain unchanged.
- **Acceptance criteria:** Dense forms reflow cleanly; labels/errors and field paths remain discoverable; sticky save does not obscure fields/focus; destructive and regulatory actions remain clearly labeled and confirmed; permissions/API behavior unchanged.
- **Verification:** Browser and keyboard workflows in both roles; field validation, save/error recovery, confirmation, long bilingual values, zoom and responsive checks. Use isolated test records only.

## Phase 8 — Cross-app verification and maintenance

- **Scope:** Reconcile implementation docs, token use, duplicate rules and visual regressions; establish a repeatable design review checklist for future components.
- **Affected files:** `docs/DESIGN_SYSTEM_AUDIT.md`, `DESIGN_TOKENS.md`, `COMPONENT_GUIDELINES.md`, this roadmap, relevant UI audit docs; all changed styles/components.
- **Dependencies:** Phases 1–7 and accepted browser/accessibility findings.
- **Acceptance criteria:** Each token has an owner/meaning; stale one-offs are removed or explained; current screenshots and accessibility results are recorded by environment/date; unresolved items stay open rather than inferred complete.
- **Verification:** Existing typecheck, lint, unit suite and production build, plus the approved browser, contrast, zoom, keyboard, assistive technology and RTL/LTR matrix. Deployment verification remains a separate release task.

## Current stop point

Phase 1 is accepted. Phase 2 is in progress: Button/IconAction and FormField contracts are implemented and tested; Button adoption and the first FormField adoption are limited to representative Admin and Storefront workflows. The optional marker now supports Arabic copy. The DS2 four-view browser matrix has passed in a fresh loopback environment; physical touch and screen-reader checks remain open. Current Admin localization route acceptance is complete with browser evidence; follow-up runtime error and long validation-message checks remain under A12 and quality assurance. Continue incrementally from the [component guidelines](COMPONENT_GUIDELINES.md), preserving native controls and application-specific composition. Code tests do not count as visual acceptance.

### Separate follow-up acceptance checks

- Capture equivalent populated Arabic Storefront pages at 390px for `af76dd6` and the accepted token implementation when a safe Development dataset is reachable. The baseline's configured remote PostgreSQL connection failed before SQL with OS `EACCES`. A local PostgreSQL 18 service currently accepts connections on `127.0.0.1:5432`, but no password was available for a read-only database listing, so its contents and approval as a QAWAM Development dataset could not be verified. Docker is installed, but no approved dataset/container was identified. No production configuration or database was changed, and no connection bypass was attempted.
- Verify `.store-nav` finger scrolling on a physical or non-headless touch browser. Headless Chrome delivered touch events but did not perform native overflow scrolling; pointer-wheel scrolling changed RTL `scrollLeft`, and keyboard focus reached all seven nav links with visible focus outlines and scroll adjustments.
- Capture authenticated Admin shell and representative routes in English/LTR and Arabic/RTL when a safe local authenticated session exists. Current Admin routes redirect to login without a session; the login is database-backed. Localization implementation and visual acceptance are tracked separately.
- Complete the component/state contrast and visual audit described above; existing sample contrast calculations are not a full state matrix.
