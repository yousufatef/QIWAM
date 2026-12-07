# Qawam implementation checklist

Reconciled **4 December 2026** against the [original specification](../i-need-to-make-lucky-kurzweil-of-0774055a-3f03-42a5-9d24-6d4f2d1e7d39.md), later approvals, current source, read-only Development checks, and recorded browser and integration results. Open task IDs map to the [remaining-work roadmap](PROJECT_ROADMAP.md). The [UI/UX audit](UI_UX_AUDIT.md) preserves dated observations.

A checked item names a verified result within its stated environment. Open items may contain working code and stay unchecked until enough acceptance evidence exists. Local, fixture and earlier Preview evidence leaves hosted production verification open.

## Current Stage

The catalog foundation, bilingual shopping journey, Admin catalog and sourcing workflows, and standalone guest COD are verified within the environments below. Storefront completion is still the active milestone. The [roadmap](PROJECT_ROADMAP.md#recommended-next-milestone) lists the next task and the storefront dependencies that carry into Admin completion. Launch scope remains five departments, 18 categories, 27 approved product templates and 31 planned variants. The commercial model uses ready-made branded products and guest COD. Gym gear, sportswear, sports accessories and private label are excluded.

| Environment | Verified state |
| --- | --- |
| **Neon Development Â· localhost:3000** | Read-only audit on 4 December found **27 published demo products, 31 demo variants, five demo brands and four test-only wellness fixtures**. All original product IDs and 31 plans were preserved. All plans are Pending. There are zero commercial variants, real wellness reviews and orders. Three migrations are recorded. Of 27 delivery records, one is active and configured. Its provenance and release approval are unverified. Checkout is quote-only in this mode. A fresh GET from localhost:3000 returned HTTP 200 and all 27 demo products. |
| **Neon Preview Â· historical checks** | Pooled TLS, two catalog/auth migrations, owner sign-in and catalog writes were verified in the earlier Preview context. Before the demo, the audited catalog had 27 inactive products and 31 sourcing plans. A separate hosted Preview target was not checked in this reconciliation. The original spec grouped Preview and local development, so a distinct hosted branch and target still need verification. |
| **Disposable local PostgreSQL Â· loopback demo and integration DBs** | Verified 104 bilingual catalog routes on the loopback demo. Independently completed database-backed test COD orders and tracking, concurrency and cancellation in isolated environments. Four loopback wellness previews were non-purchasable. |
| **Vercel hosted storefront** | The earlier deployment audit returned 200 for catalog and delivery endpoints but zero public products. Production can now expose the same Neon test fixtures with the explicit `QAWAM_NEON_DEMO_VERCEL=1` opt-in and matching Neon pins. The Vercel environment variables and hosted rendering still need confirmation. |
| **Production** | Launch data and full commerce remain unverified. The Vercel test-catalog mode shows a preview notice, disables order placement, and prevents indexing. A local production-mode process previously exposed zero fixtures before this opt-in was added. |

The Neon Development seed reran without duplicates. Cleanup was rehearsed in a transaction and rolled back. Demo products, prices and wellness fixtures remain separate from commercial sourcing and approvals. [Development runbook](../README.md#neon-development-catalog-on-port-3000) Â· [Commercial baseline and publication gates](CATALOG_PUBLICATION_READINESS.md)

## Setup and architecture

- [x] Establish Next.js 16 App Router, React, strict TypeScript, and a reproducible dependency lockfile.
- [x] Separate catalog configuration, domain rules, Hono routes, server services, and Drizzle schema.
- [x] Mount the Hono API and test its health response and structured validation errors.
- [x] Document local setup, database migration and owner bootstrap commands, and available local checks in the README.
- [ ] **Q1** Resolve original dependency and architecture deviations. Bag and compare use serialized browser storage and native controls in place of the specified state/primitive libraries. Preserve verified behavior while deciding whether a migration is warranted. Track motion under E4 and managed media/email under I2â€“I3.
- [ ] **Q2** Establish repeatable CI for lint, typecheck, tests, production build, and migration consistency.
- [x] Split remaining work into ordered storefront, admin, fulfillment, provider, QA, SEO and release milestones. The roadmap records each open check and its dependencies. [Roadmap](PROJECT_ROADMAP.md)

## Environment, database, and migrations

- [x] Move the Neon `DATABASE_URL` into `.env.local`. Verify the example contains empty placeholders, local settings are ignored, and the credential-bearing local file is untracked.
- [x] Verify a pooled Neon Preview connection with a verified TLS client connection.
- [x] Apply both catalog/auth migrations in the historical Preview setup and verify both journal entries.
- [x] Verify the historical Preview catalog/auth snapshot against Drizzle. It contained nine application tables and 38 columns before the commerce migration.
- [x] Record the pre-seed Preview baseline. It contained zero taxonomy records, category assignments, products, brands, and variants.
- [x] Generate `ADMIN_JWT_SECRET` locally in the ignored `.env.local`. The auth service requires that secret and `DATABASE_URL`.
- [x] Provision the first Preview owner through the bootstrap CLI and verify the stored password is bcrypt-hashed at work factor 12.
- [ ] **P1** Have the owner set a permanent password through the hidden local prompt. Automated verification used a generated password held only in memory.
- [x] Verify the original catalog seed creates five departments, 18 categories with assignments and 27 inactive drafts without duplicate records on rerun. This is the pre-demo baseline.
- [x] Backfill all 31 approved sourcing plans onto the 27 matching Neon product drafts and verify the plan keys and relationships. See the [catalog readiness audit](CATALOG_READINESS_AUDIT.md).
- [x] Verify admin plan sourcing, owner review, CSV export and dry-run import, validation and stale-write handling. Edge loaded all 31 plans and previewed the exported CSV against Neon without writes. Isolated PostgreSQL tests verified saves and review.
- [ ] **A1** Obtain documented commercial offers and source the 31 planned sellable variants. All 31 plans are Pending in Neon Development. Fixture SKUs, stock and prices never enter the sourcing record.
- [ ] **A2** Add governed store settings and defaults for shipping, announcements, homepage and messages. All 27 governorate rows and static goal definitions already exist. Complete managed goals under A6 and real tariffs under C2.
- [ ] **C1** Add durable schemas and migrations for bundles, settings, CMS/banners and the notification outbox as their features land. Orders, item snapshots, status history, promos, delivery and tracking limits already have migrations.
- [ ] **Q3** Add and verify query indexes and constraints needed for catalog joins, login attempts, stock, orders, tracking, and alert retries as those workloads are implemented.
- [ ] **P2** Rehearse migration concurrency, backup/restore, recovery and separate Development, Preview and Production database selection. The current Development seed cleanup rehearsal covered fixture restoration only.

## Authentication and authorization

- [x] Verify that the anonymous catalog admin API and SKU review API reject unauthenticated requests.
- [x] Verify that the verification service rejects staff approval requests before database access.
- [x] Verify Preview-backed owner sign-in, authenticated admin page and session endpoint, the signed-out admin redirect, and the 12-hour Secure, HttpOnly and SameSite cookie attributes.
- [x] Verify five failed Preview sign-in attempts are rejected and the sixth is throttled with `429`. Remove the test counter before verifying successful login.
- [x] Verify an authenticated write without a CSRF header is rejected, logout clears the cookie, and logout-all invalidates the previous token.
- [ ] **Q4** Verify wrong-password timing, deployed proxy/IP handling, expiry, deactivation, role changes, and multi-session behavior beyond the tested logout-all path.
- [ ] **A3** Implement owner-only user management, staff onboarding, and a role matrix for all future admin areas.

## Catalog data, pricing, and inventory

- [x] Verify five launch departments, 18 categories, 27 product templates, and 31 planned variants in code and tests.
- [x] Verify the shared model enforces category/type membership and catches duplicate normalized pack/flavor combinations.
- [x] Verify skin type accepts supported overlapping values and Arabic content falls back to English when needed.
- [x] Verify combined price, stock, and flavor filters match one eligible variant.
- [x] Verify current bag validation uses the selected catalog SKU's current price and stock, aggregates duplicate lines, and removes unavailable lines in tests.
- [x] Verify Preview owner-created draft, bilingual product edits, two variant inserts, price and stock changes, and an owner category-attribute update. Restore the original assignment and remove all test records.
- [x] Verify a temporary product publishes, reflects edits, and unpublishes in both English and Arabic. Validate the current variant price and stock through the bag endpoint.
- [ ] **A4** Verify brand, taxonomy settings and hosted images in the intended Preview environment and complete a commercial bulk import with sourced data. The private bilingual sourcing CSV and editable catalog already work.
- [ ] **A5** Finalize bilingual labels, category-assigned fields, allowed values, functional product attributes, cross-category comparison rules, and merchandising goals against sourced products.
- [ ] **A6** Finish catalog operations with managed goal/brand lifecycle, safe deactivation and archive behavior, reordering, filters and bulk activation. Product search, editable sort order and variant deactivation already exist.
- [ ] **A7** Complete the actual SKU dossiers for the offers tracked under A1. Confirm authorized suppliers, brand, SKU and GTIN where available, exact pack, labels, claims, flavors or scents, nutrition, approved prices, stock, shelf life and replenishment. Recheck later commercial edits against the sourcing review.
- [ ] **S1** Recheck integer EGP prices, compare-at values, unlimited/low stock, best-before, rounding and per-serving values on sourced products. The product detail low-stock message is implemented and verified below.
- [x] Verify the S1 selected-SKU low-stock message for 1â€“5 units. On 6 December, unit tests covered 1, 5, 6, sold out and unlimited in both languages. Edge opened eight product detail views at English 1440px and Arabic 320px against an isolated in-memory catalog and checked the label and purchase controls. No catalog records were changed.
- [ ] **S2** Verify the implemented Vitamin C display and existing body moisturizer fields against approved, sourced bilingual SKU content. Variant switching and publication rules passed isolated fixture and API verification below.
- [x] Implement and verify the selected-SKU Vitamin C display. An owner approves or withdraws the exact saved form, concentration and evidence. Evidence or SKU identity changes invalidate approval. The public listing, detail and compare responses omit all internal references and review data. On 6 December, Edge verified two distinct reviewed SKUs and an unreviewed SKU at English 1440px and Arabic 320px, including variant changes, stock labels and add-to-bag. Disposable PostgreSQL verified permissions, stale reviews, conflicts, withdrawal and source redaction.
- [x] **S3** Open a bilingual search dialog from the header with a 250 ms debounce, a 120-character query limit, up to 20 results and five recent searches. Results use the eligible public catalog and link to the selected SKU. Edge on Neon Development verified desktop keyboard navigation at 1440px and Arabic RTL, emulated touch and scrolling at 320px. Automated checks covered whitespace, input limits, request cancellation, late responses, retry, history and search exclusion for inactive products and variants, hidden categories and unapproved wellness. Public SKU lookup was outside this pass.
- [ ] **Q5** Recheck freshness after catalog, inventory, taxonomy and approval changes in the release environment. Bilingual fixture publish and unpublish already passed. Retain live reads/no-store until any proposed cache can prove invalidation and fail-closed behavior.
- [ ] **A8** Complete the commercial importer CLI, readable dry runs, stable slug/SKU upserts, image handling and production confirmation. The transactional product JSON endpoint and sourcing CSV are separate and already implemented.

## Health & Wellness SKU verification

- [x] Verify in tests that fish oil weight cannot substitute for separate EPA and DHA, and that pack count is required independently of serving information.
- [x] Verify in tests that an approval survives routine price and stock changes, becomes invalid on changed SKU evidence, and fails closed after expiry.
- [ ] **A9** Configure and verify each exact Egyptian-market SKU's classification, registration or authorization, label, warnings, claims, and Qawam sales-channel eligibility before activation or publication. Verify each D3 SKU independently.
- [ ] **A10** Verify complete data for each sourced product: multivitamin nutrient amounts, D3 strength and warnings, elemental magnesium with separate compound weight where declared, and separate EPA/DHA. Test the exact label basis and separate pack/serving fields.
- [x] Verify in Preview that an unverified wellness SKU cannot be activated, published, or imported active, that owner approval without a matching evidence record fails, and that the draft is absent from public reads.
- [ ] **A11** Use a genuinely sourced SKU to verify positive wellness publication. Also verify staff submission, rejection, expiry, re-review, and history on PostgreSQL. The isolated fixture happy path already passed.
- [ ] **Q6** Verify the approval audit-history access, expiry handling and evidence permissions. Isolated public responses omitted private sourcing fields. Recheck all evidence privacy surfaces in hosted Preview.
- [ ] **Q7** Verify withdrawal from search, listing, detail, compare, bag, checkout and sitemap for revoked, modified, expired or superseded wellness approvals. Unit and service gates exist. Development fixtures do not provide commercial or hosted evidence.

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
- [ ] **S4** Publish approved English and Arabic policy and support content and verify all approved contact/social links on the intended target. The six bilingual routes, footer navigation, draft noindex metadata and existing order-tracking action are implemented. Final copy, legal identity, shipping and refund decisions, public contact/social destinations and release-target checks remain pending. [Content approval register](POLICY_CONTENT_APPROVAL.md)
- [x] Verify S4 draft pages and navigation in Edge on localhost:3000 with Neon Development. All twelve routes rendered at 1440px in English and 320px in Arabic. The run checked 34 footer destinations, keyboard and emulated touch, both language switches, localized tracking, pending contact channels, noindex metadata, sitemap exclusion and 404 responses for unknown paths. Hosted verification remains open under S4.
- [ ] **S5** Render the approved announcements, banners, goals, bestsellers, bundles, timed offers, testimonials and closing calls to action with reviewed content in both locales. Existing hero and catalog sections are functional. Verify CMS visibility and order after A15–A16, with bundles from C5 and eligible catalog items.
- [x] Verify all approved catalog routes on the isolated development storefront. Both languages served 104 routes in total, covering home, listing, five departments, 18 categories, and 27 product details. The browse API returned all 27 templates and 31 sample variants. An attempted quote for an unapproved wellness preview returned 409.
- [x] Verify demo isolation in the local production build. Even when pointed at the demo database with the demo flag set, the build returned zero demo listings, 404 for a demo detail, and 409 for a demo checkout quote.
- [x] Populate the pinned Neon development branch for storefront review. Neon contains 27 original products with 31 linked demo variants, five demo brands, and four labeled wellness fixtures. Verified original IDs, titles, category links and plan data, seed idempotence, and a rollback-only cleanup rehearsal. The production-mode smoke returned no fixture products or brands.
- [x] Verify the Neon-backed demo in Edge at localhost:3000. Both catalog languages showed all 27 products. Tested product details, categories, search, filters, sorting, cart and COD quote review. Admin displayed 27 fixture products, 31 inventory rows, 31 sourcing plans and the explicit wellness fixture notice.
- [ ] **S6** Verify the completed form facet, category and brand directories, media, badges and option counts with sourced SKUs in both locales. The listing and API now share form filtering; the directory links preserve applicable filters, and option counts use in-stock matches. Neon Development has 27 fixtures with zero recorded product forms and zero secondary gallery images. Positive sourced form matches, approved secondary imagery and final merchandising review remain pending.
- [x] Verify S6 against the existing Neon Development catalog at localhost:3000. Edge at 1440px in English and 320px in Arabic verified 18 categories under five departments, five eligible demo brands, combined category/brand/price/availability filtering, prices sorted as displayed, zero results for an unavailable form, filter persistence, option counts, badges, and image fallback. Isolated tests verified positive form matches, alternate image selection and publication exclusions.
- [ ] **S7** With sourced products, verify card image crops, localized labels, selected-SKU prices and availability on mobile and desktop. The fixture-backed card layout, image fallback and selected-SKU pricing already work. Depends on exact SKU data and approved media.
- [ ] **S8** With sourced products, verify galleries, warnings, dates, attributes and exact label facts against each selected variant in both locales. The product detail layout and controls already render these fields. Depends on exact SKU dossiers and approved media.
- [x] **S9** Verify the mobile sticky buy bar and Buy now on the existing checkout path. At 320px in Arabic, Edge scrolled past the inline controls, retained quantity two and the selected SKU, and added it to the bag through the sticky controls. At 1440px in English, Buy now added the SKU and opened quote-only checkout. The existing unavailable-SKU and quick-add verification still applies.
- [ ] **S10** Verify sourced values and approved pack thumbnails in both locales. The same-category picker on product details and the one-item tray, comparison thumbnails, compact mobile identity row and shared SKU links are implemented. [Current storefront refinement audit](UI_UX_REFINEMENT_AUDIT.md)
- [x] Verify S10 with Edge against the Neon Development catalog. The picker supported keyboard and touch, Arabic search, direct comparison with the selected SKU, and Escape focus restoration. Shared links restored an empty saved pair. Swap, differences, variant updates, mixed-category limits, saved-item replacement, the one-item tray and the all-category fallback were exercised. The identity row stayed visible while scrolling at 320px in both directions.
- [x] Fix compare state updates so rapid selection of two distinct products retains both. Reproduced the original case on the updated build and verified both selections.
- [ ] **I1** Build customer-initiated WhatsApp and share actions using the approved product, checkout success, tracking, footer and Admin contact templates. Keep automated WhatsApp owner-only.
- [ ] **Q8** Verify dense filters, long names, comparison tables, galleries, bag and Admin editor at 320px in both directions, and repeat purchase and drawer gestures on a physical phone. Prior Edge viewport checks establish a baseline.
- [ ] **Q9** Verify shared typography, spacing, color, focus and feedback states across actual bilingual SKU and CMS content. The shared fonts, tokens and core states already exist. Sourced assets and approved merchandising content are pending.
- [ ] **Q10** Verify keyboard traversal, landmarks, announcements, labels/state, dialog focus, resized and reflowed layouts, non-color cues and screen-reader behavior across the release flow. Targeted keyboard checks leave the broader audit open.
- [ ] **Q11** Verify Arabic copy and mixed-direction names, currencies and SKUs in storefront and Admin, including locale switching. Storefront RTL and LTR route checks already passed; full bilingual Admin controls depend on A13.

## Bag, checkout, ordering, and inventory transactions

- [x] Review the existing code and specification and document the COD lifecycle, concurrency design, and additive schema plan. See [commerce architecture](COMMERCE_ARCHITECTURE.md).
- [x] Verify the additive commerce migration against isolated PostgreSQL 18. All three migrations ran, with 15 application tables, 27 inactive zones, and zero orders immediately after migration.
- [x] Verify standalone SKU quotes, guarded stock updates, duplicate retry, and immutable order snapshots against PostgreSQL. Concurrent requests for the last unit allowed only one order.
- [x] Verify English desktop and Arabic mobile checkout, invalid phone feedback, stale bag pricing, order success, and guest tracking in Edge against isolated PostgreSQL.
- [x] Reverify the full guest journey with the approved demo assortment. Both browser orders passed search and filtering, variant selection, bag persistence and edits, stale-quote rejection, paid or free shipping after a discount, checkout, inventory snapshots, and account-free tracking.
- [x] Verify protected order search, status changes, cancellation and finite stock restoration. Edge verified cancellation, and integration tests verified concurrency, authorization and a generic tracking mismatch.
- [ ] **P3** Apply the reviewed migration on the intended hosted Preview target where needed and verify schema, HTTPS cookies, full COD and tracking there. Neon Development already has the commerce migration and its checkout is quote-only.
- [x] Apply the existing commerce migration to Neon Development and verify COD quote review with example fees. Verify both UI and API disable order placement. The current audit found zero orders.

- [x] **S11** Complete the bag drawer, delivery guidance and free-shipping progress. Edge used the Arabic drawer at 320px on Neon Development to verify the selected SKU and quantity, increase the quantity, remove the line, and review delivery fees, estimated total, ETA and free-shipping progress from the quote. Existing checkout, revalidation and local persistence evidence is recorded above. Release delivery rates remain open under C2.
- [x] Fix rapid quick-add updates and align card pricing with the SKU Quick Add selects. Edge verified both retained bag lines and the available SKU price when a cheaper variant was sold out.
- [x] **S12** Add a guest wishlist with persistent saved-product slugs, a header count and drawer, and toggles on cards and details. The drawer uses the current public catalog for localized names, price and availability. Edge on localhost:3000 verified English at 1440px and Arabic at 320px, including empty state, card/details synchronization, persistence across locales, emulated touch, removal and Escape with focus restoration.
- [ ] **C2** Approve real fees and ETAs and enable serviceable governorates in the release target. All 27 records and owner editing exist. Development currently has one persisted active configured rate. Its provenance and release approval are unverified.
- [x] Verify owners can configure delivery zones and promotions, staff cannot change those settings, and concurrent orders cannot both consume the final redemption.
- [x] Implement server-authoritative quotes, validated line quantities, the post-discount free-shipping threshold, and EGP totals for standalone SKUs.
- [x] Implement guest COD checkout, validation, busy and error feedback, and an idempotency key. Hosted HTTPS verification remains a release task.
- [x] Verify atomic standalone placement, variant-row locks, decrement of finite stock, immutable item and pricing snapshots, promotion usage, and duplicate replay.
- [ ] **C3** Verify a standalone line and a bundle competing for the same SKU, plus cancellation and stock restoration. Standalone concurrency and cancellation already passed.
- [x] Verify order success, removal of the purchased bag lines, session-scoped lookup credential and safe totals and delivery display.
- [x] Verify rate-limited guest lookup, generic mismatches, token-protected data, and the nonindexed tracking timeline.
- [ ] **C4** Add status counts, printable invoices and courier/support/returns handoff checks. Existing order search, fulfillment, transitions, snapshots and restocking remain. Owner alerts and resend are under I4.
- [ ] **C5** Implement bundle administration/page, transparent savings, one-line bag entries, component availability, and component-level stock deduction/restoration.

## Admin dashboard, CMS, and integrations

- [ ] **A12** Confirm before discarding dirty catalog edits during in-app navigation, map server validation errors to their fields, and add keyboard-accessible confirmations to destructive Admin actions. The editor guards same-origin link navigation and unload; validation responses map field paths to focusable controls, and correcting a matching control clears that issue pending resave. Removal of unsaved variants, label facts and images asks for confirmation; order cancellation has a native dialog. **Automated checks, 6 December:** typecheck and lint passed; Vitest passed 13 files and 71 tests, with three database-backed files and 11 tests skipped. Four new unit tests cover validation-path parsing, matching and clearing. **Still unverified in a browser:** stay/cancel, discard without persistence, focus/scroll to the correct field, field correction and failed-save recovery. The editor catch path retains state by inspection, but failed-save retention was not exercised. Auth/CSRF middleware and catalog role gates were unchanged in this work; owner/staff runtime permissions were not exercised. Current verification boundary (6 December 2026): no Vercel project link/CLI, Preview URL, connected authenticated browser, or Edge CDP session is available in this checkout, so no hosted browser scenario was exercised. The ignored local environment is configured for a remote Neon endpoint; its Development branch identity and dedicated synthetic Owner/Staff accounts are unconfirmed. No remote database writes were made. Safe next verification requires an explicitly confirmed Neon Development branch (never production), synthetic-only fixtures, dedicated disposable Owner and Staff accounts, and an authorized Vercel Preview URL pointed exclusively at that branch. Stay/cancel, discard persistence, validation focus/scroll, correction, failed-save recovery, and runtime permission outcomes remain unverified. Keep A12 open.
- [ ] **A13** Add bilingual Admin controls, role-specific affordances and the remaining shell preferences. In progress: the Admin shell now has a saved English/Arabic preference for navigation and account controls; page content remains English and requires broader localization and review.
- [ ] **A14** Add Cairo-time sales and order reporting, pending counts, low stock and bestsellers after agreeing which orders contribute to revenue. Catalog overview counts are already implemented.
- [ ] **A15** Build the approved owner settings, homepage and banners screens. User management, bundles and WhatsApp have separate tasks. Existing catalog, orders, delivery and promotion screens remain.
- [ ] **A16** Add CMS section visibility/reordering, content/CTA targeting, separate media where needed, and preview.
- [ ] **A17** Add publication-readiness signals for sourced items. Check Arabic content, brand, image, verified positive stock/pricing, exact SPF50+ and other assortment-specific rules. The Admin Published badge reflects the stored flag. Prevent sourcing drift on later SKU edits and surface blockers before activation.
- [ ] **I2** Configure signed Cloudinary direct uploads, optimization, image lifecycle, alt-text requirements, and secure validation. Current editor accepts image URLs.
- [ ] **I3** Implement Resend store new-order and optional customer confirmation emails, verified sender/domain, templates, failure visibility and retries. Confirm order commit survives provider failure.
- [ ] **I4** Implement CallMeBot owner recipients and alerts, secured credentials, template previews, test delivery, outbox/retry/resend, and new-order dashboard badge and sound. Customer WhatsApp remains click-to-chat.

## SEO, testing, security, and release readiness

- [x] Verify TypeScript, ESLint, `git diff --check`, the production build, and the current unit suite on 4 December. The S3 pass ran 48 passing Vitest tests, including nine search tests. Ten database integration tests were skipped. The separate Edge script exercised the live Neon Development storefront. Earlier isolated runs verified integration behavior.
- [x] Verify that the Preview-backed application disallows crawling and its protected admin API rejects anonymous requests.
- [ ] **E1** Complete bilingual canonicals, alternate URLs, localized metadata, Open Graph images, and robots/noindex. Core catalog metadata and robots exist; verify the real production origin, no duplicate internal English alias indexing, and no indexing of preview/private flows.
- [ ] **E2** Finish sitemap paths, eligible images and last-modified dates, plus Product/Breadcrumb/WebSite/OnlineStore structured data, manifest, llms.txt and apex redirect. A bilingual catalog sitemap exists.
- [ ] **E3** Meet the original Lighthouse ≥90 thresholds for Performance, SEO and Accessibility on bilingual homepage and product pages with sourced media on production-like infrastructure.
- [ ] **E4** Reconcile theme tokens, centralized bilingual copy and approved motion details with the original spec. Reduced-motion CSS exists. Evaluate the remaining motion layer against accessibility and performance before adopting it.
- [ ] **Q12** Extend existing Vitest cases where coverage is incomplete, including Egyptian phone variants, Arabic search/offer terms, promo arithmetic, transitions, template encoding and API authorization.
- [ ] **Q13** Run existing isolated integration tests and repeatable browser scenarios through CI. Fill coverage gaps for authenticated writes, publication/rollback, stale inventory, mobile/keyboard, comparison, fulfillment and account revocation.
- [ ] **Q14** Review authorization, CSRF, throttling, data exposure, secure cookies, dependency advisories, and credentials/configuration scope.
- [ ] **P4** Configure separate Vercel Preview and Production targets, verified database selection, readiness checks, observability and a tested migration/deploy workflow. The current health route only confirms that the app responds.
- [ ] **P5** Provision the domain and production-only variables, verify target DB and secrets, complete deployment acceptance, smoke tests and backups, and obtain launch sign-off.
