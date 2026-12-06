# Production catalog data diagnosis

**Investigation date: 6 December 2026**  
**Scope: read-only source/configuration review and an attempted read-only local Neon check. No database or Vercel settings were changed.**

## Root-cause conclusion

The available evidence points to a **catalog data/publication gap, not a storefront rendering defect**. The public query deliberately returns only active products that belong to active taxonomy and have at least one active, visible variant; Health & Wellness variants also need a current approval. The 27 products used by local development are tagged development fixtures and are explicitly filtered out whenever the app is running on Vercel. Separately, the ordinary catalog seed creates inactive product drafts and planned variant slots, not public products. The checked-in scripts do not seed or publish a catalog as part of the normal build/start scripts.

This explains how local can show 27 development products while the deployed store shows zero: those local fixtures are not Production merchandise. A Production database with no properly sourced, active, published commercial products will produce the observed empty state.

**The exact Production-side row-level cause is not confirmed in this investigation.** I could not access the Vercel project settings or establish a Production database connection, so I cannot say whether the Production branch has no product rows, only inactive drafts, inactive taxonomy, products without active variants, or a different exclusion. I also cannot confirm whether an Admin save was made through Preview or Production. Do not treat a branch mismatch or an unapplied migration as established fact.

## Database identity and comparison

| Target | What is confirmed | What is not confirmed |
| --- | --- | --- |
| Local app configuration | The ignored `.env.local` was inspected only through a sanitized metadata script. Its `DATABASE_URL` target is Neon host `ep-mute-snow-behtykmw-pooler.c-9.us-east-2.aws.neon.tech`, database `neondb`, port 5432. The Neon demo opt-in, endpoint fingerprint match, and 64-character branch fingerprint setting are present. No username, password, or connection string was printed. | A branch fingerprint is a hash, not a human-readable branch identity. A live Neon `current_setting('neon.branch_id', true)` query was not completed, so the actual branch ID and current database counts were not verified in this run. The connection attempt failed with OS `EACCES` before SQL could run. |
| Vercel Production | The repository records a prior anonymous Production storefront audit returning zero public products and correctly rendered empty states (see `docs/IMPLEMENTATION_CHECKLIST.md:16`). | No Vercel CLI, linked project metadata, authenticated Vercel integration, Production URL/environment values, or read-only Production DB connection is available here. The Production Neon project, branch, database name, and applied migration state therefore remain unknown. |
| Neon Development/history | The 4 December read-only report records 27 drafts, 31 Pending plans, zero commercial SKUs, and zero published products in its Neon-backed workspace (`docs/CATALOG_PUBLICATION_READINESS.md:3-11,62`). A separate checklist entry records 27 fixture products and 31 fixture variants on Neon Development (`docs/IMPLEMENTATION_CHECKLIST.md:13,110`). | These are dated prior observations, not a fresh Production query, and the docs explicitly distinguish the workspace from an independently confirmed hosted Production target. |

The sanitized local connection target and historical Neon Development observations do not establish that Production and local use different branches. **That comparison requires Vercel Production environment metadata and a read-only query to each confirmed target.**

## Data-flow findings

### Local fixtures are not Production catalog data

- `config/demo.ts:8,18-25` only enables Neon demo mode when `NODE_ENV` is development, `VERCEL` is unset, the explicit opt-in is enabled, and the configured endpoint and branch pins are present.
- `server/modules/catalog/service.ts:102-112,114-137` rejects fixture products unless that development-only gate is on. It also requires an active product and active category and department.
- The same service only exposes active variants, removes products with no visible variant, and applies a current-approval check to Wellness (`server/modules/catalog/service.ts:113-137`).
- The README says `db:seed-catalog` creates 27 **inactive drafts** with 31 planned option slots and that “the public catalog starts empty” (`README.md:13`). The seed sets each new product’s `active` field to `false` and writes no commercial variant rows (`scripts/seed-catalog.ts:50-68`).
- The Neon fixture seed is a separate development-only flow. It calls migrations and contains update/insert/delete operations (`scripts/seed-neon-demo.ts:88-96,120-130,143-148`). It was not run during this investigation and must not be pointed at Production.

### Admin writes use the database attached to that application environment

- The Admin API is protected by an authenticated session (`server/app.ts:125-133`). Product save and import routes call `saveProduct` and `importCatalog` (`server/app.ts:185-192`). Those service methods write through the application’s `database()` connection in a transaction (`server/modules/catalog/service.ts:325-355`).
- Therefore an Admin save persists to the database configured for the specific deployment receiving that Admin request. A save in Preview writes Preview’s configured database; a save in Production writes Production’s configured database. The source does not prove which deployment was used for any past saves.
- The schema stores products, their brand/category references, variants, and verification rows in separate relations (`server/db/schema.ts:4-42`). Creating a product draft alone does not create a publicly eligible catalog item.

### Publication and eligibility requirements

The public query reads the application’s `DATABASE_URL` in a read-only repeatable-read transaction (`server/modules/catalog/service.ts:78-80`). A catalog item can disappear from public results when any of these fail:

1. Product `active` is false.
2. Its category or mapped department is not active.
3. It is a Development fixture and the runtime is Vercel/Production, where the demo gate is off.
4. It has no active visible variant; planned sourcing options do not count as variants.
5. A Wellness SKU lacks a current approval for the exact reviewed product/variant fingerprint.

The documented commercial workflow is more than clicking Save: complete exact-SKU sourcing, have an Owner verify the sourcing plan, register/select the actual brand, save the SKU inactive, complete separate Owner regulatory approval for Wellness when applicable, then explicitly activate the SKU and publish the product. The full operator sequence and content checks are in `docs/CATALOG_PUBLICATION_READINESS.md:13-23,52-58` and sourcing rules in `docs/CATALOG_SOURCING.md:12-14`.

The ordinary seed or a successful Admin draft save is not evidence that a product is public. The data must pass the public eligibility filters above.

## Counts and exclusions

| Measure | Local/Development evidence | Production evidence from this investigation |
| --- | --- | --- |
| Product rows | Historical read-only Neon workspace report: 27 drafts. Historical Neon Development fixture report: 27 demo products. | No direct read-only query available. The user-provided observed public result is zero eligible products. |
| Published/active products | Historical baseline report says zero published commercial products; demo fixture state is a separate reversible mode. | Unknown. No Prod counts were queried. |
| Variants | Historical baseline: zero commercial variants; fixture mode separately has 31 demo variants. | Unknown. |
| Exclusion reasons by product | Source filters are confirmed; prior records show drafts/fixtures do not represent commercial publication. | Cannot enumerate products or assign per-product exclusion reasons without read-only Production data. |
| Brands, taxonomy, approvals | Historical Development/baseline counts are documented above. | Unknown. |

An attempted fresh aggregate query against the sanitized local Neon target was guarded to require the local Development demo opt-in and branch pin, and wrapped in `BEGIN READ ONLY`/`ROLLBACK`. It failed with OS `EACCES` before a database query ran. No query against Production was attempted. No customer or personal rows were selected.

## Migrations, import, and deployment workflow

- The repository contains three migration journal entries: `0000_red_kulan_gath`, `0001_flimsy_silhouette`, and `0002_cod_commerce` (`server/db/migrations/meta/_journal.json:4-24`). The journal only describes repository migrations; Production’s applied migration table could not be inspected.
- `package.json:5-19` defines `build`, `start`, and explicit `db:migrate`, catalog seed, and fixture seed commands. There is no package `prebuild`/`postbuild` migration or catalog seed hook. The repository has no accessible Vercel project/deployment config here, so an external Vercel build hook cannot be ruled in or out.
- A missing catalog migration is not supported by the available evidence as the explanation for an empty response: missing catalog tables would ordinarily make the query fail, whereas the reported storefront returns the empty catalog state. Still, the Production schema and migration journal need read-only verification before ruling migration state out completely.
- The documented Neon workspace had the catalog schema and drafts but lacked the later COD tables as of the dated audit (`docs/CATALOG_PUBLICATION_READINESS.md:9`). That is a separate commerce readiness issue and does not establish the Production catalog’s migration state.
- Catalog import exists (`POST /admin/products/import`), but dry-run mode intentionally rolls back and cannot publish products (`server/modules/catalog/service.ts:336-355`). No import/sync execution history or Vercel logs were available, so a failed import cannot be claimed as the cause.

## Evidence limits and access needed

The following access was not available: authenticated Vercel project/environment inspection, a verified Production deployment URL and project identity, the Production `DATABASE_URL` target metadata, a Production Neon read-only connection, and Production application/import logs. `DATABASE_URL` values and secrets were not printed. The attempted local remote-DB connection was blocked by OS `EACCES`; no bypass or alternate database endpoint was attempted.

To turn the likely data-gap conclusion into a definitive Production diagnosis, an operator with approved access should provide or perform:

1. Vercel project identity and the **Production** environment’s database host/database metadata (redact user, password, query credentials, and full URL); do the same for Preview if comparing it. Record the Neon project and branch names from the approved control plane without changing them.
2. Read-only queries against the explicitly confirmed Production and Preview branches for the migration journal, counts of products by active state, variants by active state, active taxonomy, brands, and Wellness approvals. Then evaluate the same eligibility predicates as `eligibleCatalog`; return aggregate counts and product identifiers/slugs only if they are non-personal, never customer data.
3. Confirmation of which deployment received prior Admin saves/imports and whether imports were applied versus dry-run. Use existing Vercel logs/audit records; do not repeat an import to test it.

## Proposed remediation after Production target is confirmed

1. Confirm that Vercel Production’s configured Neon branch is the intended Production branch and that its catalog migrations are current. Do not switch branches or run migrations until the target and change authorization are confirmed.
2. If the branch has only the seeded draft templates, use the approved catalog publication workflow with real, authorized commercial SKU evidence. The demo fixtures and `db:seed-neon-demo` are not a Production import source.
3. For each approved product, complete exact SKU sourcing and Owner verification; create/register its real brand; save a commercial variant inactive; complete separate exact-SKU Owner approval for regulated Wellness products; then activate the variant and publish the product. Keep anything lacking evidence inactive.
4. Verify the result using a read-only Production catalog query and the anonymous storefront in English and Arabic. Confirm the same item’s active product, active category/department, active variant, and current approval where applicable. Do not rely only on the Admin “Published” flag.
5. If the Production branch already contains eligible commercial data, investigate the mismatch between the app’s configured database target and the verified branch or inspect runtime query/deployment logs before changing catalog data.

No remediation was performed. No Production credentials or data were accessed or changed.
