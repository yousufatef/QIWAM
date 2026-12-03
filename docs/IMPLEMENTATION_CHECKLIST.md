# Qawam implementation checklist

Audit date: **3 December 2026**. Baseline: [original project specification](../i-need-to-make-lucky-kurzweil-of-0774055a-3f03-42a5-9d24-6d4f2d1e7d39.md), with subsequent catalog approvals taking precedence. See [UI/UX audit](UI_UX_AUDIT.md) for page-level findings and the improvement order.

A checked item names a verified result. An unchecked item can contain substantial code. Record the actual state and evidence before changing it to checked. A local or Preview pass does not establish production readiness.

**Current stage:** Catalog, storefront, admin, and guest COD commerce are implemented. Commerce verification uses disposable PostgreSQL databases. The last Neon Preview check reported the first owner and the 27 approved inactive drafts, with zero commercial variants or published products. The approved launch is 5 departments, 18 categories, 27 product templates, and 31 planned sellable variants. Gym gear, sportswear, and sports accessories are excluded from launch.

## Setup and architecture

- [x] Establish Next.js 16 App Router, React, strict TypeScript, and a reproducible dependency lockfile.
- [x] Separate catalog configuration, domain rules, Hono routes, server services, and Drizzle schema.
- [x] Mount the Hono API and test its health response and structured validation errors.
- [x] Document local setup, database migration and owner bootstrap commands, and available local checks in the README.
- [ ] Adopt the remaining approved libraries as their features land. Current comparison and bag persistence use browser storage directly. Signed Cloudinary uploads, Resend, and motion tooling are absent.
- [ ] Establish repeatable CI for lint, typecheck, tests, production build, and migration consistency.
- [ ] Split the present catalog milestone into separately verifiable foundation, commerce, fulfillment, and release milestones. Record the checks for each release candidate.

## Environment, database, and migrations

- [x] Move the Neon `DATABASE_URL` into `.env.local`. Verify the example contains empty placeholders, local settings are ignored, and the credential-bearing local file is untracked.
- [x] Verify a pooled Neon Preview connection with a verified TLS client connection.
- [x] Apply both generated catalog/admin migrations to Preview and confirm both journal entries.
- [x] Verify the 9 Preview application tables and 38 columns against the Drizzle snapshot, including SQL types, nullability, and primary-key, unique, and foreign-key counts.
- [x] Record the pre-seed Preview baseline. It contained zero taxonomy records, category assignments, products, brands, and variants.
- [x] Generate `ADMIN_JWT_SECRET` locally in the ignored `.env.local`. The auth service requires that secret and `DATABASE_URL`.
- [x] Provision the first Preview owner through the bootstrap CLI and verify the stored password is bcrypt-hashed at work factor 12.
- [ ] Have the owner set a permanent password through the hidden local prompt. Automated verification used a generated password held only in memory.
- [x] Seed 5 departments, 18 categories with their attribute assignments, and 27 inactive product drafts. Verify a second seed run inserts no duplicates or variants.
- [ ] Source and verify the 31 planned sellable variants. Their option plans remain in code until exact SKUs, prices, stock, and labels are available.
- [ ] Add governed seed data for all 27 governorates, goals and store settings, including defaults for announcements, shipping, homepage, and messages.
- [ ] Add durable schema and migrations for orders, order items and status history, promos, delivery zones, bundles, settings, CMS/banners, tracking/rate limits, and the alert outbox.
- [ ] Add and verify query indexes and constraints needed for catalog joins, login attempts, stock, orders, tracking, and alert retries as those workloads are implemented.
- [ ] Rehearse migration concurrency, backup/restore, rollback, and separate Preview versus production database configuration.

## Authentication and authorization

- [x] Verify that the anonymous catalog admin API and SKU review API reject unauthenticated requests.
- [x] Verify that the verification service rejects staff approval requests before database access.
- [x] Verify Preview-backed owner sign-in, authenticated admin page and session endpoint, the signed-out admin redirect, and the 12-hour Secure, HttpOnly and SameSite cookie attributes.
- [x] Verify five failed Preview sign-in attempts are rejected and the sixth is throttled with `429`. Remove the test counter before verifying successful login.
- [x] Verify an authenticated write without a CSRF header is rejected, logout clears the cookie, and logout-all invalidates the previous token.
- [ ] Verify wrong-password timing, deployed proxy/IP handling, expiry, deactivation, role changes, and multi-session behavior beyond the tested logout-all path.
- [ ] Implement owner-only user management, staff onboarding, and a role matrix for all future admin areas.

## Catalog data, pricing, and inventory

- [x] Verify five launch departments, 18 categories, 27 product templates, and 31 planned variants in code and tests.
- [x] Verify the shared model enforces category/type membership and catches duplicate normalized pack/flavor combinations.
- [x] Verify skin type accepts supported overlapping values and Arabic content falls back to English when needed.
- [x] Verify combined price, stock, and flavor filters match one eligible variant.
- [x] Verify current bag validation uses the selected catalog SKU's current price and stock, aggregates duplicate lines, and removes unavailable lines in tests.
- [x] Verify Preview owner-created draft, bilingual product edits, two variant inserts, price and stock changes, and an owner category-attribute update. Restore the original assignment and remove all test records.
- [x] Verify a temporary product publishes, reflects edits, and unpublishes in both English and Arabic. Validate the current variant price and stock through the bag endpoint.
- [ ] Complete Preview write verification for brand, taxonomy display settings, images, and a successful bulk import with sourced data. Implementation exists for these paths.
- [ ] Finalize bilingual labels, category-assigned fields, allowed values, functional product attributes, cross-category comparison rules, and merchandising goals against sourced products.
- [ ] Finish brand, category, goal, product and variant maintenance, including safe deactivation, reorder, bulk activation, search, and soft-delete behavior where applicable.
- [ ] Confirm brands, suppliers, exact SKU combinations, labels, claims, flavors or scents, sizes, units, nutrition, prices, stock, shelf life, and replenishment.
- [ ] Verify whole-EGP prices, compare-at rules, unlimited stock, low stock, best-before data, rounding, and price-per-serving display against representative products and edge cases.
- [ ] Expose verified Vitamin C form and concentration, moisturizer texture/skin feel/intended use, and other sourced differentiators in shopper-facing UI. Some evidence and editor fields are present today.
- [ ] Add normalized bilingual/Arabic search, SKU lookup where appropriate, typed limits, and caching policy. Current discovery filters the fetched catalog and has no search route.
- [ ] Verify freshness after product changes. Current catalog and approval eligibility reads are live; defer introducing caching until invalidation and fail-closed behavior are both verified.
- [ ] Complete importer dry-run output, SKU/slug re-run behavior, images, and production confirmation. A transactional authenticated JSON endpoint exists. CLI and format agreement remain open.

## Health & Wellness SKU verification

- [x] Verify in tests that fish oil weight cannot substitute for separate EPA and DHA, and that pack count is required independently of serving information.
- [x] Verify in tests that an approval survives routine price and stock changes, becomes invalid on changed SKU evidence, and fails closed after expiry.
- [ ] Configure and verify each exact Egyptian-market SKU's classification, registration or authorization, label, warnings, claims, and Qawam sales-channel eligibility before activation or publication. Verify each D3 SKU independently.
- [ ] Verify complete data for each sourced product: multivitamin nutrient amounts, D3 strength and warnings, elemental magnesium with separate compound weight where declared, and separate EPA/DHA. Test the exact label basis and separate pack/serving fields.
- [x] Verify in Preview that an unverified wellness SKU cannot be activated, published, or imported active, that owner approval without a matching evidence record fails, and that the draft is absent from public reads.
- [ ] Run positive approval and publication with an exact, genuinely verified SKU. Verify the remaining staff submission, rejection, expiry, re-review, and audit-history flows against PostgreSQL.
- [ ] Verify audit trail, evidence reference access, and absence of internal evidence in public responses.
- [ ] Verify that a revoked, modified, expired, or superseded SKU disappears from search, listings, product details, compare, bag, future checkout, and any cache or sitemap. Unit and service rules exist. Live publication has no test data.

## Storefront, product details, and interaction design

- [x] UI milestone 1: shared storefront header, department navigation, footer, locale switch, focus indicators, and bilingual search entry. Verified with lint, typecheck, tests, and isolated Edge route and locale-switch checks.
- [x] UI milestone 2: dedicated bilingual home, editorial hero, department links, featured categories, and public-data merchandising with a quiet empty state. Verified the home and department routes using isolated fixtures.
- [x] UI milestone 3: selected-SKU card pricing, live facet counts, dependent filters, responsive filter dialog, sorting, and listing states. Edge verified five fixture-backed catalog views and Escape dismissal on mobile.
- [x] UI milestone 4: product gallery, structured facts, variant-specific price and availability, quantity selection, label sections, and related products. Edge verified five fixture-backed views, gallery dismissal, quantity changes, and the unavailable SKU state.
- [x] UI milestone 5: serialize bag validation and updates, refresh bag quantities and totals, and repair rapid comparison selection. Edge retained both items in both lists after rapid actions and verified bag quantity change and removal.
- [x] UI milestone 6: admin overview, dedicated catalog screens, searchable product and inventory tables, sectioned product and variant forms, and private SKU evidence screens. Edge verified 16 route visits, the product search, inventory anchors, evidence field rendering, and the anonymous redirect to sign-in.
- [x] UI milestone 7: responsive and targeted keyboard audit at 375, 390, 768, 1280, and 1440 CSS pixels. Completed 116 fixture-backed Edge route visits with no page-level horizontal overflow. Verified Arabic and English direction, skip-link focus, modal focus and Escape return, and saved the screenshots linked in the audit.

- [x] Verify English and Arabic routes, page language/direction, and the signed-out admin redirect against the built application connected to Neon Preview.
- [x] Inspect all currently implemented page types in a fixture-backed Edge audit. The sampled routes rendered at 320, 390, 768, and 1440 CSS pixels without page-level horizontal overflow.
- [ ] Add policy and support links and wishlist navigation once the corresponding features are available. The responsive storefront header, footer, department navigation, locale switch, and search are implemented.
- [ ] Extend the dedicated bilingual homepage with CMS editing and the remaining approved content sections. The hero and discovery sections are implemented, and featured products, eligible offers, and brands use public catalog data.
- [ ] Review live facet counts, search terms, empty filters, and sort behavior against sourced catalog data. The listing now has a filter toolbar and mobile dialog, dependent filters, result counts, and reset controls.
- [ ] Review real product image crops, labels, price, and availability on cards with the sourced launch catalog. Card hierarchy, the image fallback, and selected-SKU pricing are implemented.
- [ ] Validate sourced galleries, warnings, dates, attributes, and label facts in both locales. The product detail layout and controls support all these fields.
- [ ] Add the mobile buy bar when checkout is ready. Flavor and pack selection, unavailable combinations and quantity controls are implemented, and the locale switch preserves the selected SKU query.
- [ ] Review sourced comparisons and add product thumbnails. The picker, swap, variant selection, table, differences and limited states, and replacement dialog are implemented.
- [x] Fix compare state updates so rapid selection of two distinct products retains both. Reproduced the original case on the updated build and verified both selections.
- [ ] Implement product question/share and customer-initiated WhatsApp links using approved templates.
- [ ] Complete responsive inspection down to 320px for dense filters, long Arabic/English names, comparison tables, product media, bag and editor, with at least one real mobile touch check.
- [ ] Validate the bilingual design system against actual product and merchandising content. Shared fonts, tokens, focus styles, and core loading, empty, error and status states are implemented.
- [ ] Test keyboard traversal, landmarks, status announcements, control labels and state, dialog focus, text resizing/reflow, non-color cues, and screen-reader behavior. Sampled checks are not an accessibility conformance result.
- [ ] Validate Arabic copy quality, RTL layouts, mixed-direction numbers/currencies/SKUs, and locale switch availability across storefront and admin.

## Bag, checkout, ordering, and inventory transactions

- [x] Review the existing code and specification and document the COD lifecycle, concurrency design, and additive schema plan. See [commerce architecture](COMMERCE_ARCHITECTURE.md).
- [x] Verify the additive commerce migration against isolated PostgreSQL 18. All three migrations ran, with 15 application tables, 27 inactive zones, and zero orders immediately after migration.
- [x] Verify standalone SKU quotes, guarded stock updates, duplicate retry, and immutable order snapshots against PostgreSQL. Concurrent requests for the last unit allowed only one order.
- [x] Verify English desktop and Arabic mobile checkout, invalid phone feedback, stale bag pricing, order success, and guest tracking in Edge against isolated PostgreSQL.
- [x] Verify protected order search, status changes, cancellation and finite stock restoration. Edge verified cancellation, and integration tests verified concurrency, authorization and a generic tracking mismatch.
- [ ] Apply the reviewed commerce migration to the intended hosted environment and recheck schema, HTTPS cookies and tracking there.

- [ ] Add delivery estimates and free-shipping progress alongside delivery and checkout. Bag editing, automatic revalidation, adjustment feedback, subtotal and local persistence are implemented.
- [x] Fix rapid quick-add updates and align card pricing with the SKU Quick Add selects. Edge verified both retained bag lines and the available SKU price when a cheaper variant was sold out.
- [ ] Add wishlist state, drawer, and interactions.
- [ ] Supply approved delivery fees and ETAs and enable serviceable governorates. All 27 zone records are seeded inactive, with owner editing available.
- [x] Verify owners can configure delivery zones and promotions, staff cannot change those settings, and concurrent orders cannot both consume the final redemption.
- [x] Implement server-authoritative quotes, validated line quantities, the post-discount free-shipping threshold, and EGP totals for standalone SKUs.
- [x] Implement guest COD checkout, validation, busy and error feedback, and an idempotency key. Hosted HTTPS verification remains a release task.
- [x] Verify atomic standalone placement, variant-row locks, decrement of finite stock, immutable item and pricing snapshots, promotion usage, and duplicate replay.
- [ ] Exercise a standalone line and a bundle competing for the same SKU once bundles are implemented. Standalone concurrency and cancellation restoration passed.
- [x] Verify order success, removal of the purchased bag lines, session-scoped lookup credential and safe totals and delivery display.
- [x] Verify rate-limited guest lookup, generic mismatches, token-protected data, and the nonindexed tracking timeline.
- [ ] Add order alerts, retry/resend, and printable invoices. Order status transitions, fulfillment notes, cancellation, and inventory impact are implemented.
- [ ] Implement bundle administration/page, transparent savings, one-line bag entries, component availability, and component-level stock deduction/restoration.

## Admin dashboard, CMS, and integrations

- [ ] Add in-app navigation confirmation, field-level server validation, and accessible confirmations for destructive admin actions. The admin shell, search, tables, sectioned editor, save status, and browser unload warning are implemented.
- [ ] Provide bilingual admin controls and role-specific affordances. Current admin shell is English with bilingual content inputs.
- [ ] Implement dashboard metrics and reporting after agreeing which statuses count toward revenue and bestsellers. Add Cairo-time sales ranges, pending orders, low stock, and top products.
- [ ] Build store settings, user management, bundles, homepage and banners screens. Dedicated admin screens are available for catalog, orders, delivery, and promotions.
- [ ] Add CMS section visibility/reordering, content/CTA targeting, separate media where needed, and preview.
- [ ] Configure signed Cloudinary direct uploads, optimization, image lifecycle, alt-text requirements, and secure validation. Current editor accepts image URLs.
- [ ] Configure Resend, sender/domain, order/customer messages, templates, retries or failure visibility, and transactional tests.
- [ ] Implement CallMeBot owner-only alerts, secured recipient settings, template preview, test message, outbox retry/backoff, manual resend, and dashboard refresh/notifications. Customer messages remain customer-initiated.

## SEO, testing, security, and release readiness

- [x] Rerun TypeScript, ESLint, the current 11-test Vitest suite, and the production build during the audit.
- [x] Verify that the Preview-backed application disallows crawling and its protected admin API rejects anonymous requests.
- [ ] Complete bilingual canonicals, alternate URLs, localized metadata, Open Graph images, and robots/noindex. Core catalog metadata and robots exist; verify the real production origin, no duplicate internal English alias indexing, and no indexing of preview/private flows.
- [ ] Finish and validate production sitemap for all relevant live routes and imagery, structured Product/Breadcrumb/Store data, manifest, `llms.txt`, and the apex-domain redirect.
- [ ] Measure and reach the specified Lighthouse performance, SEO, and accessibility gates in both locales on the homepage and product pages. Use real sourced media and production-like topology.
- [ ] Expand Vitest coverage for Egypt phone handling, Arabic search normalization, totals/promos, state transitions, templates, URL encoding, and API error/authorization cases.
- [ ] Add repeatable isolated integration and browser scenarios for authenticated writes, publishing, rollback, stale inventory, mobile and keyboard behavior, compare, fulfillment, and account revocation. Preview auth and catalog smoke checks passed using temporary records, which were removed afterward.
- [ ] Review authorization, CSRF, throttling, data exposure, secure cookies, dependency advisories, and credentials/configuration scope.
- [ ] Add Vercel Preview and production settings, health/readiness checks, alerting and logs, a preview migration gate, and a tested production build/deployment workflow.
- [ ] Provision domain and production-only environment variables, validate production database selection, verify order notifications/backups, and complete launch sign-off.
