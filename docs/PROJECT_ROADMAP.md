# Qawam remaining-work roadmap

Reconciled **7 December 2026**. The [implementation checklist](IMPLEMENTATION_CHECKLIST.md) is the status register. The order below reflects technical dependencies and user impact. Catalog work follows the owner-managed business model. Supplier sourcing and procurement are retired from the roadmap.

The [design-system audit](DESIGN_SYSTEM_AUDIT.md), [tokens](DESIGN_TOKENS.md), [component guidelines](COMPONENT_GUIDELINES.md), and [adoption roadmap](DESIGN_SYSTEM_ROADMAP.md) track the approved visual foundation work. Existing palette values are preserved; full Admin Arabic/RTL and English/LTR is approved. The first token milestone is implemented; Arabic at 390px currently shows clipping, which must be resolved before the phase is closed.

## Recommended next milestone

**Immediate execution order is DS2 visual/keyboard acceptance, then A12 catalog-editor safety.** DS3 and current-route A13 localization are accepted with authenticated local browser evidence. Storefront completion remains a downstream release stream: S4 awaits approved bilingual policy/support copy and verified public destinations; content-sensitive S6–S8/S10 await owner-managed SKU data and approved media. The full dependency and blocker register is in the [launch readiness report](LAUNCH_READINESS_REPORT.md). [Content approval register](POLICY_CONTENT_APPROVAL.md) · [Owner-managed publication requirements](CATALOG_PUBLICATION_READINESS.md) · [Storefront refinement audit](UI_UX_REFINEMENT_AUDIT.md)

**7 December business-model update.** Supplier sourcing and procurement were removed. Owners now create products and variants directly; existing server-side pricing, inventory, and publication validation remain. Exact-SKU Health & Wellness and Vitamin C compliance reviews remain independent. [Owner-managed catalog workflow](CATALOG_PUBLICATION_READINESS.md)

**Admin dashboard and owner-managed catalog completion** follows DS2 visual acceptance. Start Admin work with **A12, catalog editor safety**. The Admin editor supports direct product and variant edits without a supplier record or database migration. Current-route A13/DS3 localization is accepted; future Admin modules still need role-matrix coverage. A14 needs the revenue definition. A15 is the owner CMS/settings foundation for A16 and S5. A17 should surface owner-managed publication requirements and keep Wellness approval separate. Keep Development quote-only and reserve synthetic orders for isolated integration environments.

## Ordered milestones

### 1. Storefront completion

**Checklist** S1, S2, S4, S5, S6, S7, S8, S10. S3, S9, S11 and S12 are verified.

- Complete policy and support publication when approved copy and destinations are available. Continue collection and card details and comparison polish. Keep physical-device and broader accessibility checks under Q8–Q11.
- Complete catalog-content-sensitive work as the owner adds product media and labels. This includes image crops, price and stock presentation, Vitamin C form, supported claims, grounded attributes and comparison values. The remaining homepage sections depend on CMS and the relevant merchandising features.
- The homepage comparison CTA remains part of S5. The product detail and single-item comparison tray are the verified picker entry points for S10.
- **Dependencies and blockers** · Approved policy/support copy and contacts, media rights, actual SKU content from milestone 2, homepage controls from milestone 2, bundles from milestone 3 and click-to-chat from milestone 4. The first slice can use current demo data.
- **Evidence to close** · Browser use in both languages and on mobile. Demonstrate search/filter/empty states, accessible dialogs and variant controls, a persistent wishlist and cart, localized galleries, and approved live content. Record sourced-data checks separately from demo checks.

### 2. Admin dashboard and commercial catalog completion

**Checklist** A2, A3, A4, A5, A6, A8, A9, A10, A11, A12, A13, A14, A15, A16, A17. Former supplier-sourcing tasks A1 and A7 are retired, not completed.

- Start with A12 editor navigation and field errors and verify confirmation behavior across Admin screens. Then complete the owner-managed catalog lifecycle and bulk operations, publication readiness, roles/users, bilingual controls, sales reporting, settings, and home/banner CMS when their prerequisites are met. The catalog JSON importer and owner-managed CSV are available; build a separate commercial importer only if an owner workflow requires it.
- Record owner-approved product identity, brand, label content, media, prices, stock and regulatory evidence as applicable. The old plans and supplier research are historical and are not requirements. [Catalog publication runbook](CATALOG_PUBLICATION_READINESS.md)
- **Dependencies and blockers** · Complete owner-managed product data, separate Egyptian-market wellness evidence, category content decisions, approved dashboard revenue definitions, and the signed upload workflow from milestone 4. Settings/CMS and bundle/outbox schema work is shared with milestone 3.
- **Evidence to close** · Exercise owner and staff boundaries, stale edits, importer repeat/dry-run, brand/taxonomy/media writes and safe deactivation. Verify a real approved SKU appears in both locales and a withdrawn SKU disappears. Verify wellness review history and expiry separately.

### 3. Commerce and fulfillment completion

**Checklist** C1, C2, C3, C4, C5.

- Keep the existing standalone COD order flow, immutable snapshots, inventory locks, cancellation and tracking. Add bundle schemas and component checks, then verify component-level stock conflicts, deduction, and restoration under concurrent standalone sales. Finish invoice printing, order status counts, and courier/support and returns procedures.
- Establish and approve delivery fees, ETAs and serviceable zones for the actual release target. The 27 zone records and owner editor already exist. Development's sample quote behavior and its persisted active rate provide no approval for real delivery.
- **Dependencies and blockers** · Approved delivery and returns procedures, eligible real products, agreed launch bundle definitions, and confirmed order/alert events for milestone 4.
- **Evidence to close** · Verify transactional stock and promo integrity, fulfillment/cancellation including a returned bundle, printable order data and permitted delivery zones in isolated PostgreSQL and then on the authorized Preview target.

### 4. External integrations

**Checklist** I1, I2, I3, I4. I2/I3 have implementation in progress in code; see [integration setup](INTEGRATIONS_SETUP.md) for the migration, environment, and external verification gates.

- Finish verification for the implemented Cloudinary upload/delete lifecycle and Resend transactional outbox. Reuse current gallery fields; complete owner status visibility and authorized sender setup before enabling live dispatch. CallMeBot remains separate future work.
- Add bilingual click-to-chat and sharing where approved. Customer WhatsApp stays initiated by the customer. Keep orders commit-safe during any provider failure.
- **Dependencies and blockers** · Cloudinary and Resend credentials are locally configured but remain private; the additive migration is not applied. Resend's sender domain is unverified, and a test recipient policy is required. No Production configuration or data was accessed.
- **Evidence to close** · Verify upload and removal authorization, notify-once behavior, retry on failure, delivery to an approved test destination, isolated Admin/Storefront browser behavior, and Vercel cron execution. Customer WhatsApp remains manual/click-to-chat only.

### 5. Quality assurance and security

**Checklist** Q1, Q2, Q3, Q4, Q5, Q6, Q7, Q8, Q9, Q10, Q11, Q12, Q13, Q14.

- Start repeatable CI and test-target protection early. Keep browser and integration suites independent of active Neon data. Add missing role, session, security, freshness and regulatory withdrawal coverage. Validate constraints and indexes using the actual catalog and commerce queries.
- Finish real-device, RTL/LTR, keyboard, assistive-technology, zoom/reflow and final visual checks. Decide whether spec-level library changes justify replacing verified behavior.
- **Dependencies and blockers** · A safe disposable database and CI target, current browsers and a physical phone, stable release features, representative approved content and independent access-control review. Existing local smoke checks and fixture tests provide a baseline.
- **Evidence to close** · CI results and reproducible browser runs, negative role/CSRF/session checks, query and backup evidence, and a documented pass/fail record for release-critical accessibility and data privacy.

### 6. SEO and performance

**Checklist** E1, E2, E3, E4.

- Finish canonical and alternate coverage, localized descriptions and Open Graph images, structured data, sitemap completeness, manifest, llms.txt and apex routing. Keep private and preview URLs out of indexing.
- Meet the original Lighthouse thresholds with real sourced images. Reconcile the existing tokens, localization and motion with the spec before adopting new visual tooling.
- **Dependencies and blockers** · Approved assets and copy, production-like Preview origin and infrastructure, stable routes and finished CMS. A fixture screenshot or successful production build provides limited performance evidence.
- **Evidence to close** · Validate redirects, canonicals, robots, structured data and sitemap. Record Lighthouse ≥90 scores for Performance, SEO and Accessibility on the English and Arabic homepage and product pages.

### 7. Production deployment

**Checklist** P1, P2, P3, P4, P5.

- Confirm owner access, individual Development/Preview/Production targets and credential boundaries. Rehearse migration, backup, restore and rollback. Verify hosted Preview under HTTPS with private tracking, staged delivery, orders, notifications and observability.
- Keep any requested Vercel test-catalog deployment behind the explicit fixture opt-in, with orders disabled and indexing off. Deploy the commercial catalog only after SKUs and approvals, delivery terms, provider verification, final QA and explicit launch sign-off. Switch indexing on only for the verified production origin.
- **Dependencies and blockers** · Separate verified infrastructure and domain, owner-confirmed catalog data and inventory, applicable wellness approvals, real rates and operating procedures, email and owner-alert readiness, and completion of preceding release gates. The Development fixture cleanup and local production-mode guard already passed.
- **Evidence to close** · Record deployment target, migrations, HTTPS/auth and locale smoke results, catalog and quote verification, order and notification checks, and backup/rollback evidence. Confirm fixture isolation and disabled orders for any test-catalog deployment.

## Feature status after reconciliation

| Status | Code and verification finding |
| --- | --- |
| **Fully implemented and verified within scope** | Bilingual core storefront through list/details and guest bag, normalized search, bilingual search dialog with recent queries, category filtering, variant selection and comparison state, and persistent guest wishlist. Protected Admin catalog/variant editing, owner-defined pricing and inventory, owner-managed catalog CSV, separate wellness approval, and fixture publish/unpublish. Standalone COD quote, idempotency, last-unit concurrency, test orders, fulfillment transitions, restocking and guest tracking passed against disposable PostgreSQL. Neon Development separately verified demo rendering and quote-only behavior. |
| **Partially implemented** | Merchandising homepage uses existing catalog data and has no editable CMS. Product/compare and bag have working core controls with polish remaining. Admin uses searchable owner-managed catalog, editable variants, orders, promotions and delivery. Store/user settings, content CMS, sales analytics, detailed readiness and end-to-end operator tooling remain. Catalog import/export is available through JSON and CSV. Metadata and a bilingual sitemap cover eligible core catalog routes. |
| **Implemented with verification still open** | Hosted Preview owner/CSRF/HTTPS retest on the confirmed target, positive commercial wellness approval, recorded evidence access and withdrawal on all public surfaces, live catalog freshness, sourced media and labels, hosted COD and approved delivery rates, fuller accessibility/real-device tests, production indexing and speed. |
| **Missing** | Product image upload and signed media deletion, bundles end to end, Resend, CallMeBot owner-alert outbox and resend, customer click-to-chat, print invoice, managed goals/settings/users, editable CMS/banners and sales reporting, missing SEO artifacts, and repeatable CI/Vercel release automation. |

## Documentation discrepancies resolved

- The drafts-only count described the earlier commercial baseline. The current Neon Development catalog has 27 published demo fixtures and no commercial variant rows. The Development rate count was corrected to one persisted active configured rate. Its approval remains open.
- The legacy checklist described search normalization, moisturizer details and checkout delivery guidance as missing. Current code implements bilingual discovery and search history, texture/skin-feel/intended-use rendering, approved Vitamin C display, and quoted ETA/free-shipping feedback in the bag and checkout. Commercial label verification remains open. [Discovery](../lib/catalog/discovery.ts) · [Product details](../app/%5Blocale%5D/products/%5Bslug%5D/page.tsx) · [Checkout](../components/store/checkout.tsx)
- The baseline UI audit predates dedicated Admin screens, variant selection, compare and bag persistence fixes, checkout, tracking and fulfillment. Those historical findings retain their date. The new checklist records subsequent verification. [UI/UX audit](UI_UX_AUDIT.md)
- Original spec details still differ in the current reusable implementation. The API uses live reads with no-store rather than a verified tagged cache, English uses an internal `/_en` rewrite, and tracking credentials stay in session storage and are sent by POST. Supplier plans were retired on 7 December 2026 and are no longer an acceptance requirement. The original spec's Vercel build/migration workflow, dedicated SEO artifacts and provider integrations remain open. [API](../server/app.ts) · [Tracking](../components/store/tracking.tsx) · [Proxy](../proxy.ts)
- The S3 pass ran typecheck, lint and 48 passing Vitest tests, with 10 database integration tests skipped. Edge rechecked the search experience on Neon Development at 320px and 1440px. This pass made no database writes.
