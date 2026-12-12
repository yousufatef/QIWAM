# Qawam remaining-work roadmap

Reconciled **8 December 2026**. The [implementation checklist](IMPLEMENTATION_CHECKLIST.md) is the status register. The first-version order follows the user's requested sequence. Catalog work uses the existing 27 demo products; supplier sourcing and procurement are retired from the roadmap.

Design-system audit, tokens, component guidelines and roadmap preserve the accepted foundation; DS2 touch and screen-reader checks are deferred under Post-launch.

## Recommended next milestone

**First-version execution order:** A12, A17 and C4 acceptance are complete. Continue with Q5, then Q8, E1, Q4, Q14, P2, P4, and P3, one task at a time. Keep demo order placement disabled and the site noindexed. Preserve the Health & Wellness publication gate. Content-dependent acceptance stays open with a "waiting for real data" note; demo fixtures do not satisfy it. See the [Post-launch list](IMPLEMENTATION_CHECKLIST.md#post-launch-deferred-do-not-work-before-launch). The full dependency and blocker register is in the [launch readiness report](LAUNCH_READINESS_REPORT.md).

**7 December business-model update.** Supplier sourcing and procurement were removed. Owners now create products and variants directly; existing server-side pricing, inventory, and publication validation remain. Exact-SKU Health & Wellness and Vitamin C compliance reviews remain independent. [Owner-managed catalog workflow](CATALOG_PUBLICATION_READINESS.md)

**Admin dashboard and owner-managed catalog:** A12 editor safety acceptance and A17 publication readiness are complete. Wellness approval remains separate. The Admin editor supports direct product and variant edits without a supplier record or database migration. Current-route A13/DS3 localization is accepted. Keep demo catalog behavior quote-only and reserve any order placement checks for isolated integration environments.

## Ordered milestones

### 1. Storefront completion

**Checklist** S1, S2, S4, S6, S7, S8, S10. S3, S9, S11 and S12 are verified.

- Complete policy and support publication when approved copy and destinations are available. Continue collection and card details and comparison polish. Q8 remains a first-version physical-device check; the broader accessibility audit is deferred.
- Complete catalog-content-sensitive work as the owner adds product media and labels. This includes image crops, price and stock presentation, Vitamin C form, supported claims, grounded attributes and comparison values. The remaining homepage sections depend on CMS and the relevant merchandising features.
- The homepage comparison CTA remains part of S5. The product detail and single-item comparison tray are the verified picker entry points for S10.
- **Dependencies and blockers** · Approved policy/support copy and contacts, media rights, actual SKU content from milestone 2, homepage controls from milestone 2, bundles from milestone 3 and click-to-chat from milestone 4. The first slice can use current demo data.
- **Evidence to close** · Browser use in both languages and on mobile. Demonstrate search/filter/empty states, accessible dialogs and variant controls, a persistent wishlist and cart, localized galleries, and approved live content. Record sourced-data checks separately from demo checks.

### 2. Admin dashboard and commercial catalog completion

**Checklist** A4, A5, A12, A13, A17. Deferred Admin tasks are listed under Post-launch.

- A12 editor navigation, field recovery, keyboard confirmation and Owner/Staff category-assignment boundaries passed in isolated local acceptance. A17 publication readiness is implemented and blocks fixture publication while preserving editability. A4/A5 remain dependent on owner-approved catalog decisions and sourced records; demo fixtures do not satisfy those requirements.
- Record owner-approved product identity, brand, label content, media, prices, stock and regulatory evidence as applicable. The old plans and supplier research are historical and are not requirements. [Catalog publication runbook](CATALOG_PUBLICATION_READINESS.md)
- **Dependencies and blockers** · Complete owner-managed product data, separate Egyptian-market wellness evidence, category content decisions, approved dashboard revenue definitions, and the signed upload workflow from milestone 4. Settings/CMS and bundle/outbox schema work is shared with milestone 3.
- **Evidence to close** · Exercise owner and staff boundaries, stale edits, importer repeat/dry-run, brand/taxonomy/media writes and safe deactivation. Verify a real approved SKU appears in both locales and a withdrawn SKU disappears. Verify wellness review history and expiry separately.

### 3. Commerce and fulfillment completion

**Checklist** C2, C4. Deferred bundle/schema work is listed under Post-launch.

- C4 status counts, a printable order-snapshot invoice, and courier/support/returns handoff checks passed a synthetic full-lifecycle browser acceptance on isolated PostgreSQL. Keep COD quote behavior and synthetic order tests isolated; real order placement stays disabled in demo mode. Owner-approved delivery fees and ETAs are waiting for real data.
- C4 internal order alerts passed isolated PostgreSQL integration and Headless Edge acceptance in desktop English/LTR and mobile Arabic/RTL. Separate Owner and Staff sessions verified live alerts, sound preferences, repeated polling and silent unread catch-up. Hosted Preview verification stays under P3. [Implementation checklist](IMPLEMENTATION_CHECKLIST.md#admin-dashboard-cms-and-integrations)
- C2 real delivery fees, ETAs and serviceable zones are waiting for owner-approved real data. Demo quote values do not satisfy C2.
- **Dependencies and blockers** C4 uses synthetic test orders only in an isolated database. Real delivery fees and ETAs are waiting for owner-approved data.
- **Evidence to close** · Verify transactional stock and promo integrity, fulfillment, cancellation and printable order data in isolated PostgreSQL. On authorized Preview, use P3 for authenticated navigation, quote-only checkout and the demo placement guard. Bundle returns remain post-launch.

### 4. External integrations

**Checklist** No integration tasks are in the first-version sequence. I1-I4 are listed under Post-launch.

- Cloudinary and Resend readiness is tracked in the Admin integrations section of the implementation checklist. Their migrations are applied to Neon Development. CallMeBot remains under Post-launch.
- WhatsApp integrations, automated customer order-status delivery, and customer sharing are deferred to post-launch. COD order placement remains disabled in demo mode.
- **Dependencies and blockers** Verify migration state separately on authorized Preview. Provider and delivery acceptance remain post-launch work.
- **Evidence to close** Verify the hosted environment against the integration entries in the implementation checklist.

### 5. Quality assurance and security

**Checklist** Q4, Q5, Q8, Q14. Deferred quality tasks are listed under Post-launch.

- Complete Q4, Q5, Q8 and Q14 in the requested order. Keep test targets isolated and use live reads for catalog freshness. Q8 needs a physical phone for its device check.
- Broader keyboard, assistive-technology and zoom/reflow review is deferred under Post-launch.
- **Dependencies and blockers** · A safe disposable database and CI target, current browsers and a physical phone, stable release features, representative approved content and independent access-control review. Existing local smoke checks and fixture tests provide a baseline.
- **Evidence to close** · CI results and reproducible browser runs, negative role/CSRF/session checks, query and backup evidence, and a documented pass/fail record for release-critical accessibility and data privacy.

### 6. SEO and performance

**Checklist** E1. E2-E4 are listed under Post-launch.

- Complete E1 bilingual canonical/alternate URLs and localized metadata while keeping demo and private routes noindexed. Verify against the intended deployment origin.
- Sourced-image performance and remaining SEO artifacts are deferred; demo assets are not commercial evidence.
- **Dependencies and blockers** · Approved assets and copy, production-like Preview origin and infrastructure, stable routes and finished CMS. A fixture screenshot or successful production build provides limited performance evidence.
- **Evidence to close** Validate bilingual canonicals, alternates, metadata and robots against Preview; leave the demo noindexed.

### 7. Production deployment

**Checklist** P2, P4, P3. P1/P5 remain separate account and launch-signoff tasks.

- Follow P2, then P4, then P3. Confirm Development and Preview targets and credential boundaries without accessing or changing Production. Keep the demo catalog behind the fixture opt-in, with orders disabled and indexing off.
- Deploy only the demo catalog in this first version. Do not access or change Production; do not enable real orders or indexing.
- **Dependencies and blockers** Confirmed isolated Preview infrastructure. Owner-confirmed catalog data and inventory remain waiting for real data. No Production access is permitted in this sequence.
- **Evidence to close** Record the Preview target, migration state, HTTPS/auth and locale smoke results, catalog and quote verification, blocked order placement, and rollback evidence. Full orders stay in isolated tests.

## Post-launch (deferred; do not work before launch)

C5, C3, A2, A15, A16, S5, C1, I1, I2, I3, I4, A3, A6, A8, A14, E2, E3, E4, Q1, Q2, Q3, Q9, Q10, Q11, Q12, Q13, DS2, A9, A10, A11, Q6, Q7.

Keep these tasks open. Where acceptance depends on approved commercial data or content, mark it "waiting for real data"; demo fixtures do not satisfy that requirement.

C5, C3, A2, A15, A16, S5, C1, I1, I2, I3, I4, A3, A6, A8, A14, E2, E3, E4, Q1, Q2, Q3, Q9, Q10, Q11, Q12, Q13, DS2, A9, A10, A11, Q6, Q7.

## Feature status after reconciliation

| Status | Code and verification finding |
| --- | --- |
| **Fully implemented and verified within scope** | Bilingual core storefront through list/details and guest bag, normalized search, bilingual search dialog with recent queries, category filtering, variant selection and comparison state, and persistent guest wishlist. Protected Admin catalog/variant editing, owner-defined pricing and inventory, owner-managed catalog CSV, separate wellness approval, and fixture publish/unpublish. Standalone COD quote, idempotency, last-unit concurrency, test orders, fulfillment transitions, restocking and guest tracking passed against disposable PostgreSQL. Neon Development separately verified demo rendering and quote-only behavior. |
| **Partially implemented** | Merchandising homepage uses existing catalog data and has no editable CMS. Product/compare and bag have working core controls with polish remaining. Admin uses searchable owner-managed catalog, editable variants, orders, promotions and delivery. Store/user settings, content CMS, sales analytics, detailed readiness and end-to-end operator tooling remain. Catalog import/export is available through JSON and CSV. Metadata and a bilingual sitemap cover eligible core catalog routes. |
| **Implemented with verification still open** | Hosted Preview owner/CSRF/HTTPS retest on the confirmed target, positive commercial wellness approval, recorded evidence access and withdrawal on all public surfaces, live catalog freshness, sourced media and labels, hosted quote-only checkout and the demo placement guard, approved delivery rates, fuller accessibility/real-device tests, production indexing and speed. |
| **Missing** | Hosted media and email acceptance, bundles end to end, CallMeBot owner-alert outbox and resend, customer click-to-chat, managed goals/settings/users, editable CMS/banners and sales reporting, missing SEO artifacts, and repeatable CI/Vercel release automation. |

## Documentation discrepancies resolved

- The drafts-only count described the earlier commercial baseline. The current Neon Development catalog has 27 published demo fixtures and no commercial variant rows. The Development rate count was corrected to one persisted active configured rate. Its approval remains open.
- The legacy checklist described search normalization, moisturizer details and checkout delivery guidance as missing. Current code implements bilingual discovery and search history, texture/skin-feel/intended-use rendering, approved Vitamin C display, and quoted ETA/free-shipping feedback in the bag and checkout. Commercial label verification remains open. [Discovery](../lib/catalog/discovery.ts) · [Product details](../app/%5Blocale%5D/products/%5Bslug%5D/page.tsx) · [Checkout](../components/store/checkout.tsx)
- The baseline UI audit predates dedicated Admin screens, variant selection, compare and bag persistence fixes, checkout, tracking and fulfillment. Those historical findings retain their date. The new checklist records subsequent verification. [UI/UX audit](UI_UX_AUDIT.md)
- Original spec details still differ in the current reusable implementation. The API uses live reads with no-store rather than a verified tagged cache, English uses an internal `/_en` rewrite, and tracking credentials stay in session storage and are sent by POST. Supplier plans were retired on 7 December 2026 and are no longer an acceptance requirement. The original spec's Vercel build/migration workflow, dedicated SEO artifacts and provider integrations remain open. [API](../server/app.ts) · [Tracking](../components/store/tracking.tsx) · [Proxy](../proxy.ts)
- The S3 pass ran typecheck, lint and 48 passing Vitest tests, with 10 database integration tests skipped. Edge rechecked the search experience on Neon Development at 320px and 1440px. This pass made no database writes.
