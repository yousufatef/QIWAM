# QAWAM launch readiness report

**Reconciled:** 7 December 2026. This report distinguishes implementation from evidence in each environment. The [implementation checklist](IMPLEMENTATION_CHECKLIST.md) is the task register; this document summarizes launch dependencies and execution order. Supplier sourcing and procurement workflows are retired. Products and variants are owner-managed through Admin.

## Verification status

| Evidence level | Current status |
|---|---|
| Implemented | Current Admin route set uses bilingual copy, locale persistence, and root `lang`/`dir`. Storefront and Admin share the existing design tokens and palette. See the [Admin localization audit](ADMIN_LOCALIZATION_AUDIT.md). |
| Automated-test verified | On 7 December, typecheck, lint, production build, and the full Vitest suite passed. The suite reports 15 files passed, 3 skipped; 80 tests passed, 10 skipped. A new test walks every literal Admin `tr()` call and every structured Admin copy entry for Arabic coverage; the focused localization suite passes. The three skipped database-backed files still require their isolated DB setup. |
| Browser verified | Authenticated loopback production-build testing used synthetic Owner/Staff accounts and disposable PostgreSQL only. Owner routes were exercised in Arabic/RTL and English/LTR; representative Dashboard, catalog forms/lists, verification, orders/dialog, login, role denials, direction, responsive layout, locale persistence and targeted keyboard focus were captured. Evidence: [Admin route captures](evidence/admin-localization/) and [login captures](evidence/admin-localization-login/). The disposable app, database, browser profile, and temporary credentials were invalidated and removed after the session. This is not comprehensive assistive-technology or physical-device verification. |
| Hosted Preview verified | Not verified for this Admin localization pass. Earlier Preview checks cover only the dated items stated in the checklist; they do not establish current bilingual Admin acceptance. |
| Production verified | No. No Production database or deployment was accessed or changed. There is no production launch acceptance evidence in this report. |

## Genuinely remaining work

### Can proceed independently with synthetic or code-only data

1. **DS2 visual and keyboard acceptance.** Button/IconAction and FormField contracts are implemented and tested, but browser acceptance of those shared controls remains open. Use a disposable synthetic checkout/catalog record; do not infer acceptance from contract tests.
2. **A12 Admin editor safety.** Verify stay/cancel and discard behavior, field-level server validation focus and correction, destructive confirmations, and failed-save recovery in the browser. Current guards and field-path mapping have unit/code evidence, but these interactions remain open.
3. **A17 publication readiness.** Review current owner-managed product blockers against publication rules and surface actionable readiness signals while retaining existing server validation and separate Health & Wellness approval. Keep open until Owner workflow and role behavior are tested.
4. **Q10/Q13 broader QA automation.** Extend repeatable browser and accessibility coverage for error recovery, dialog focus, reflow/zoom, keyboard traversal and authorization boundaries. These are not implied by the focused captures or unit tests.

### Requires owner decisions or approved business data

- **S4:** approved bilingual policy, support, shipping and refund copy; verified public contact and social destinations.
- **S1/S2, S6–S8/S10, A4/A5/A8/A9–A11:** exact commercial SKU identity, prices, label facts, media rights, category/attribute decisions, and for regulated wellness items, exact Egyptian-market classification, evidence and sales-channel approval. Demo fixtures are never commercial approval evidence.
- **C2:** approved governorate delivery fees and ETAs, plus which governorates to enable.
- **A14:** revenue/order definition for sales reporting, including which order states count.
- **S5/A15/A16:** approved homepage merchandising, banner content, CMS visibility/order, and CTA targets.
- **P1:** Owner sets a permanent password through the existing local prompt; the temporary synthetic browser account is not a release credential.

### Requires external accounts, credentials, or release infrastructure

- **I2:** Cloudinary account and approved signed-upload configuration.
- **I3:** Resend sender/domain verification and production credentials.
- **I4/I1:** CallMeBot account/recipient choices and approved customer contact/share destinations.
- **P2/P3/P4/P5:** confirmed isolated Preview and Production targets, database backup/restore and migration rehearsal, Vercel environment setup, domain and production-only variables, monitoring/readiness, deployment and launch sign-off. These steps require explicit target verification; Production database access or changes remain unauthorized unless separately approved.

## Critical path

1. Finish DS2 browser/keyboard acceptance, then A12 editor safety using isolated synthetic data.
2. Complete A17 publication-readiness behavior and role checks; proceed with owner-managed catalog operations only against approved real catalog data.
3. Obtain business decisions and approved content/data for S4, C2, A14, A15/A16 and exact-SKU work. In parallel, provision media/email/notification integrations as their external dependencies become available.
4. Establish separate Preview and Production infrastructure, verify database selection and recovery, and run the complete acceptance suite on Preview.
5. Obtain owner-approved release data and credentials, perform production migration/deployment checks, and record explicit launch sign-off.

The detailed task IDs, acceptance notes and environments remain in the [implementation checklist](IMPLEMENTATION_CHECKLIST.md) and [remaining-work roadmap](PROJECT_ROADMAP.md). DS3 is accepted for the current route set; this does not complete Phase 2, future Admin modules, the full quality audit, Preview acceptance, or Production readiness.
