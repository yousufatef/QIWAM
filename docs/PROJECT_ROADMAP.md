# Qawam remaining-work roadmap

Reconciled **4 December 2026**. The [implementation checklist](IMPLEMENTATION_CHECKLIST.md) is the status register. All 61 open checks are assigned below. The order reflects technical dependencies and user impact. Commercial sourcing, rate approval and environment planning can progress alongside development under their existing approval rules.

## Recommended next milestone

Start with **Storefront completion**, focusing on the mobile purchase path and bag. Use the populated Neon Development catalog to finish the sticky buy controls, cart drawer and delivery feedback on top of the verified variant selection, cart and COD quote flow. Review the same path in Arabic and English using keyboard and real mobile touch. This gives guests and reviewers immediate improvements without waiting for supplier offers, CMS media, or third-party credentials. Ship approved policy and support copy as it becomes available.

First-slice acceptance is a guest selecting an eligible SKU, seeing consistent price and availability, updating the bag, and reviewing a server-calculated delivery total. Verify an unavailable combination, a price or inventory change, and a narrow mobile screen. Keep Development quote-only. Complete a synthetic order only in the separately approved isolated test environment.

## Ordered milestones

### 1. Storefront completion

**Checklist** S1, S2, S3, S4, S5, S6, S7, S8, S9, S10, S11, S12.

- Finish mobile purchase and bag actions first. Then add wishlist, search overlay and history, storefront policy and support navigation, collection and card details, and comparison polish.
- Complete sourcing-sensitive work after the real media and labels are available. This includes image crops, price and stock presentation, Vitamin C form, supported claims, grounded attributes and comparison values. The remaining homepage sections depend on CMS and the relevant merchandising features.
- **Dependencies and blockers** · Approved policy/support copy and contacts, media rights, actual SKU content from milestone 2, homepage controls from milestone 2, bundles from milestone 3 and click-to-chat from milestone 4. The first slice can use current demo data.
- **Evidence to close** · Browser use in both languages and on mobile. Demonstrate search/filter/empty states, accessible dialogs and variant controls, a persistent wishlist and cart, localized galleries, and approved live content. Record sourced-data checks separately from demo checks.

### 2. Admin dashboard and commercial catalog completion

**Checklist** A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12, A13, A14, A15, A16, A17.

- Finish catalog lifecycle and bulk operations, publication readiness and later SKU sourcing consistency. Add field-level error mapping, navigation recovery, roles/users, bilingual controls, real sales reporting, settings, and home/banner CMS. Extend the existing editor and private CSV. Build the commercial importer separately.
- Obtain exact SKU dossiers and owner reviews through the existing workflow. All 31 sourcing plans are Pending in Development. The commercial tracker contains zero supplier quotes and zero purchase-ready offers. A published demo SKU and a test-only wellness record establish UI behavior only. Authorize any outreach separately. [Commercial comparison](sourcing/commercial_comparison.csv) · [Publication runbook](CATALOG_PUBLICATION_READINESS.md)
- **Dependencies and blockers** · Supplier quotations, authorization and exact labels, commercial prices and stock, separate Egyptian-market wellness evidence, category content decisions, approved dashboard revenue definitions, and the signed upload workflow from milestone 4. Settings/CMS and bundle/outbox schema work is shared with milestone 3.
- **Evidence to close** · Exercise owner and staff boundaries, stale edits, importer repeat/dry-run, brand/taxonomy/media writes and safe deactivation. Verify a real approved SKU appears in both locales and a withdrawn SKU disappears. Verify wellness review history and expiry separately.

### 3. Commerce and fulfillment completion

**Checklist** C1, C2, C3, C4, C5.

- Keep the existing standalone COD order flow, immutable snapshots, inventory locks, cancellation and tracking. Add bundle schemas and component checks, then verify component-level stock conflicts, deduction, and restoration under concurrent standalone sales. Finish invoice printing, order status counts, and courier/support and returns procedures.
- Establish and approve delivery fees, ETAs and serviceable zones for the actual release target. The 27 zone records and owner editor already exist. Development's sample quote behavior and its persisted active rate provide no approval for real delivery.
- **Dependencies and blockers** · Approved delivery and returns procedures, eligible real products, agreed launch bundle definitions, and confirmed order/alert events for milestone 4.
- **Evidence to close** · Verify transactional stock and promo integrity, fulfillment/cancellation including a returned bundle, printable order data and permitted delivery zones in isolated PostgreSQL and then on the authorized Preview target.

### 4. External integrations

**Checklist** I1, I2, I3, I4.

- Add signed Cloudinary upload/delete and media lifecycle. Start once Admin asset requirements are agreed. Reuse current gallery/media fields. Add Resend owner and optional customer confirmation, and CallMeBot owner alerts with recipient setup, transactional outbox, retries, resend and dashboard notification feedback.
- Add bilingual click-to-chat and sharing where approved. Customer WhatsApp stays initiated by the customer. Keep orders commit-safe during any provider failure.
- **Dependencies and blockers** · Approved Cloudinary access and asset policy, verified email sender and templates, owner-approved recipient setup and support number, and stable order events/outbox from milestones 2 and 3. Credentials and live sending are outside this documentation pass.
- **Evidence to close** · Verify upload and removal authorization, notify-once behavior, retry on failure, delivery to approved test destinations, and absence of automated customer WhatsApp.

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
- Deploy only after commercial SKUs and approvals, delivery terms, provider verification, final QA and explicit launch sign-off. Switch indexing on only for the verified production origin.
- **Dependencies and blockers** · Separate verified infrastructure and domain, real inventory and supplier evidence, real rates and operating procedures, email and owner-alert readiness, and completion of preceding release gates. The Development fixture cleanup and local production-mode guard already passed.
- **Evidence to close** · Record deployment target, migrations, HTTPS/auth and locale smoke results, catalog and quote verification, order and notification checks, and backup/rollback evidence. Keep test fixtures out of production.

## Feature status after reconciliation

| Status | Code and verification finding |
| --- | --- |
| **Fully implemented and verified within scope** | Bilingual core storefront through list/details and guest bag, normalized search and category filtering, variant selection and comparison state. Protected Admin catalog/variant editing and staged sourcing, bilingual CSV round-trip and validation, separate wellness gate, and fixture publish/unpublish. Standalone COD quote, idempotency, last-unit concurrency, test orders, fulfillment transitions, restocking and guest tracking passed against disposable PostgreSQL. Neon Development separately verified demo rendering and quote-only behavior. |
| **Partially implemented** | Merchandising homepage uses existing catalog data and has no editable CMS. Search has discovery logic and a global input. Product/compare and bag have working core controls with polish remaining. Admin uses searchable lists, private sourcing, editable variants, orders, promotions and delivery. Store/user settings, content CMS, sales analytics, detailed readiness and end-to-end operator tooling remain. Commercial import has a transactional JSON endpoint and separate sourcing CSV. Metadata and a bilingual sitemap cover eligible core catalog routes. |
| **Implemented with verification still open** | Hosted Preview owner/CSRF/HTTPS retest on the confirmed target, positive commercial wellness approval, recorded evidence access and withdrawal on all public surfaces, live catalog freshness, sourced media and labels, hosted COD and approved delivery rates, fuller accessibility/real-device tests, production indexing and speed. |
| **Missing** | Wishlist and dedicated cart drawer, bundles end to end, signed upload/delete pipeline, Resend, CallMeBot owner-alert outbox and resend, customer click-to-chat, print invoice, managed goals/settings/users, editable CMS/banners and sales reporting, missing SEO artifacts, and repeatable CI/Vercel release automation. |

## Documentation discrepancies resolved

- The drafts-only count described the earlier commercial baseline. The current Neon Development catalog has 27 published demo fixtures and no commercial variant rows. The Development rate count was corrected to one persisted active configured rate. Its approval remains open.
- The legacy checklist described search normalization, moisturizer details and checkout delivery guidance as missing. Current code implements normalized bilingual discovery, texture/skin-feel/intended-use rendering, and quoted ETA/free-shipping feedback. Remaining tasks target the search overlay, label-confirmed Vitamin C display, and bag/drawer experience. [Discovery](../lib/catalog/discovery.ts) · [Product details](../app/%5Blocale%5D/products/%5Bslug%5D/page.tsx) · [Checkout](../components/store/checkout.tsx)
- The baseline UI audit predates dedicated Admin screens, variant selection, compare and bag persistence fixes, checkout, tracking and fulfillment. Those historical findings retain their date. The new checklist records subsequent verification. [UI/UX audit](UI_UX_AUDIT.md)
- Original spec details still differ in the current reusable implementation. The API uses live reads with no-store rather than a verified tagged cache, English uses an internal `/_en` rewrite, tracking credentials stay in session storage and are sent by POST, and source plans use approved variants instead of a free-form matrix. Keep those differences visible when reviewing acceptance. The original spec's Vercel build/migration workflow, dedicated SEO artifacts and provider integrations remain open. [API](../server/app.ts) · [Tracking](../components/store/tracking.tsx) · [Proxy](../proxy.ts)
- The former 11-test note is historical. The documentation pass reran typecheck, lint and 36 passing unit tests with 10 database tests intentionally skipped. Earlier browser, integration and production-build evidence remains attributed to the runs that produced it. This pass made no database writes.
