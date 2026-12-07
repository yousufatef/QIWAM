# Catalog readiness audit

## Current model

QAWAM is an owner-managed store. Admin product templates are optional starters; they do not define a launch assortment. The owner creates and manages product identities, brands, categories, bilingual content, variants, SKUs, selling and compare-at prices, stock, media, and publication state directly. The previous set of 27 drafts and 31 planned options is historical database context only, not a launch requirement or publication dependency.

The current publication gates are described in [Owner-managed catalog readiness](CATALOG_PUBLICATION_READINESS.md). Ordinary products use server-side catalog validation. Health & Wellness SKUs retain independent exact-SKU review, expiry, withdrawal, and public-data privacy controls.

## Historical database baseline — 4 December 2026

The prior audit found 27 inactive product drafts across five departments and 18 categories, with 31 planned option slots and no commercial variants. The audit predates the owner-managed catalog model. Its planned slots and supplier research do not define what the owner may publish. They are retained here only to explain the older database state and why old JSON payloads may contain hidden legacy fields.

There are no supplier-specific relational tables or migrations. Historical plans and their metadata were embedded in product JSON. The application now hides and ignores them; it preserves them in stored records to avoid a destructive data migration.

## Current scope

- The owner can create a product directly or use an optional template.
- The owner can add variant rows directly and manage SKU, pack, price, compare-at, stock, availability, and variant media.
- A full catalog CSV supports preview and transactional apply. Existing product versions protect against stale imports.
- Supplier records, sourcing plans, supplier verification, and supplier CSV routes are retired.
- Health & Wellness verification remains a separate publication gate and does not depend on suppliers.

No current database contents or hosted deployment have been inspected or changed for this code update. See [IMPLEMENTATION_CHECKLIST.md](IMPLEMENTATION_CHECKLIST.md) for execution and verification status.
