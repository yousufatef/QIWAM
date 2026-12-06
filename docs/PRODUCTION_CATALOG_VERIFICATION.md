# Production catalog verification

**Status: incomplete — Production database evidence is unavailable.**

**Prepared: 6 December 2026. Read-only investigation; no database, deployment, or application changes were made.**

This document continues [the production catalog diagnosis](PRODUCTION_CATALOG_DATA_DIAGNOSIS.md). It distinguishes current observations from source-code conclusions and historical Development reports. It does not claim a Production database inspection.

## Findings at a glance

| Evidence class | Finding |
| --- | --- |
| **Observed Production storefront** | The supplied investigation context and the earlier checklist report that the Production storefront returns zero public products and renders its empty state correctly. The earlier checklist says the Production target/Neon branch still needed independent confirmation (`docs/IMPLEMENTATION_CHECKLIST.md:16-17`). No current request was made to a confirmed Production URL in this task. |
| **Observed Production database** | None. No authorized read-only Production database connection or Vercel Production environment metadata was available. Product, variant, taxonomy, brand, and approval counts for Production are unknown. |
| **Current local checkout** | Git reports `main`, matching local `origin/main`, at commit `f0cfc79637cb73fc39a25fbf714374c3f5d94727`. This identifies this workspace only; it does **not** identify the Vercel Production deployment. No uncommitted changes were present at inspection. |
| **Local database configuration** | `.env.local` exists; the prior diagnosis recorded its sanitized Neon endpoint/database metadata and development fixture pins. A live branch identity/count query could not complete because the OS denied the Neon connection with `EACCES`. This does not establish whether Production uses a different branch. |
| **User-provided configuration premise** | The user reports that Vercel Production variables were configured using `.env.local` values. If this means the `DATABASE_URL` value was copied verbatim into the active Production environment, Production and local resolve to the same configured Neon endpoint/database target. This premise has not been independently verified against Vercel. |
| **Historical Neon Development evidence** | Dated 4 December records describe a Neon-backed workspace with 27 drafts, 31 Pending sourcing plans, zero commercial variants, and zero published commercial products; a separate Development fixture run exposed 27 demo products and 31 demo variants (`docs/CATALOG_PUBLICATION_READINESS.md:3-11,62-64`, `docs/IMPLEMENTATION_CHECKLIST.md:13,107,110`). These are historical Development/workspace observations, not current Production counts. |
| **Confirmed source behavior** | Production/Vercel does not enable Neon Development fixtures. The public catalog requires an active product, active category and department, at least one active visible variant, and a current exact-SKU approval for Wellness. See `config/demo.ts:8,18-25` and `server/modules/catalog/service.ts:78-80,102-137`. |

## Phase 1 — Production environment and deployment identity

### Confirmed

- The local workspace is on `main` at `f0cfc79637cb73fc39a25fbf714374c3f5d94727`, matching its locally recorded `origin/main` reference.
- The repository has no `.vercel` project link and no `vercel` executable was found in PATH. No Vercel or Neon authenticated connector is available in this session. The environment variable name check found no Vercel or database connection variable in the current process environment.
- The application reads `DATABASE_URL` through its server database module. The public catalog query uses that application connection (`server/modules/catalog/service.ts:78-80`). Admin product save/import uses the same deployment's application database (`server/app.ts:125-133,185-192`; `server/modules/catalog/service.ts:325-355`).
- The normal package scripts list build/start and explicit database migration/seed commands, but no package prebuild or postbuild migration/seed hook (`package.json:5-19`). This cannot rule out a Vercel dashboard custom build command or external hook.
- Demo mode requires `NODE_ENV=development` and `VERCEL` to be absent (`config/demo.ts:8,18-25`). The 27 Neon Development fixtures are intentionally rejected by the catalog when the app runs in Vercel/Production (`server/modules/catalog/service.ts:104-112`).

### Unresolved

The exact Git branch, commit SHA, and deployment URL of Vercel Production are unknown. The Production environment's database provider/project, Neon branch, database name, and migration state are also unknown. Source code shows that the app is configured to use PostgreSQL via `DATABASE_URL`; the repository documentation identifies Neon as the intended provider, but this does not prove the live Production value.

### Target comparison using available local metadata

Only the `.env.local` **variable names** were read directly: `ADMIN_JWT_SECRET`, `DATABASE_URL`, `QAWAM_NEON_DEMO`, `QAWAM_NEON_DEMO_BRANCH`, and `QAWAM_NEON_DEMO_TARGET`. No values were printed. The application has no project-specific database connection variable: `DATABASE_URL` is the sole runtime database selector (`server/db/index.ts:12-16`). The local sanitized metadata check confirmed its provider is Neon, database name `neondb`, port 5432, and that its endpoint matches the local `QAWAM_NEON_DEMO_TARGET` fingerprint. A truncated hostname fingerprint was computed as `f985c8de1e2acf6a`; no hostname, username, password, or URL was printed. The local `QAWAM_NEON_DEMO_BRANCH` value is a configured SHA-256 branch pin, not the Neon branch ID itself.

The Neon project identifier and actual branch identifier are **not available from this local-only metadata check**. A branch ID is obtained by connecting and asking Neon for `current_setting('neon.branch_id', true)`; the prior guarded read-only connection attempt was blocked by OS `EACCES`. The Neon console/API is not connected here. The Vercel Production hostname fingerprint, database name, project/branch identity, and whether a Production-scoped override exists are unknown.

**Conclusion on same-vs-different target:** based on the user's statement, same database is the likely configuration. If Vercel's active Production `DATABASE_URL` was copied verbatim from this `.env.local`, local and Production use the same configured endpoint/database target (and the same branch selection carried by that connection configuration). I cannot verify that the statement refers to the currently deployed Production value or exclude a Production-scoped override, so the actual deployed target remains **unconfirmed**, not proven different. “Neon has one database environment” does not itself prove there is one branch; Neon projects can have multiple branches.

The local environment also has the `QAWAM_NEON_DEMO=1` opt-in and endpoint/branch pins. Even if those values were copied to Production, `config/demo.ts:8,18-25` disables demo mode whenever `VERCEL` is set. Thus the demo flag does not make fixtures visible on Vercel. It also does not isolate the Production Admin's writes from the database selected by `DATABASE_URL`: if the same Development target is configured, authenticated Admin changes handled by that deployment use that same target (`server/db/index.ts:12-16`; `server/modules/catalog/service.ts:325-355`).

The `.env.example` names are `ADMIN_JWT_SECRET`, `CLOUDINARY_URL`, `DATABASE_URL`, `MAIL_FROM`, `NEXT_PUBLIC_CLOUDINARY_CLOUD`, `NEXT_PUBLIC_INDEXABLE`, `NEXT_PUBLIC_SITE_URL`, `RESEND_API_KEY`, and `STORE_EMAIL`. Source requires `DATABASE_URL` to create the DB pool (`server/db/index.ts:12-16`) and `ADMIN_JWT_SECRET` (at least 32 characters) for admin authentication (`server/modules/auth/service.ts:12-15`). `NEXT_PUBLIC_SITE_URL` is consumed for canonical metadata/sitemap; `NEXT_PUBLIC_INDEXABLE` gates indexing. The other names are present in `.env.example` and the original specification, but a repository search found no direct runtime reads of them in the current application. The repository alone cannot tell which values Vercel Production currently has or whether those integrations are configured externally.

No authenticated Vercel CLI access exists in this workspace: `vercel` is not on PATH, no local Vercel executable or `.vercel` project link was found, `vercel.json` is absent, and no Vercel CLI command was run. There is no authenticated Vercel tool connection. Therefore Production environment **variable names**, deployment metadata, and override scopes could not be inspected.

### Final target/data comparison (this investigation pass)

| Check | Local | Production |
| --- | --- | --- |
| Database target | **Partially verified from local config only:** Neon, database `neondb`, port 5432; hostname fingerprint prefix `f985c8de1e2acf6a`. Actual live Neon branch ID was not queried. | **Unknown.** User-reported copy from `.env.local` implies same target only if the currently active Production `DATABASE_URL` was copied verbatim and has no Production override. No independent verification. |
| Neon project | **Unknown.** The hostname fingerprint is not a Neon project ID. | **Unknown.** |
| Neon branch | **Unknown live ID.** A local SHA-256 branch pin is configured but is not itself a branch ID; the prior connection attempt failed with `EACCES`. | **Unknown.** |
| Total products | **No current query.** Historical Development audit: 27 drafts before fixtures. | **Unknown.** |
| Active products | **No current query.** Historical baseline: zero active/published commercial products; Development demo fixtures are a separate tagged mode. | **Unknown.** |
| Published products | **No current query.** Historical baseline: zero published commercial products. | **Unknown.** Prior storefront observation: zero returned public products, which is not a row count. |
| Total variants | **No current query.** Historical baseline: zero commercial variants; separate synthetic fixture run recorded 31 demo variants. | **Unknown.** |
| Eligible products | **No current query.** Historical fixture mode returned 27 Development demo products. | **Unknown at database level.** Prior storefront observation: zero public products. |

This pass stopped before database connection: there is no authenticated Vercel CLI/project link and no authorized Neon Production target/credential. No SQL in the read-only procedure below was executed. The Production schema, migration state, counts, and per-product exclusion reasons remain unavailable; no Development count is substituted for Production evidence.

**Exact blocked step and access needed:** Vercel inspection stopped at CLI discovery because `vercel` is absent, `.vercel/project.json` is absent, `vercel.json` is absent, and there is no authenticated Vercel connector or Vercel token in the process environment. The next permitted step is either an approved Vercel CLI installation/login and project link in an authorized developer context, or a Vercel project Viewer/operator providing the Production deployment branch, commit, URL, and environment variable names/scopes. To compare the effective `DATABASE_URL`, that authorized operator must calculate only a host/endpoint fingerprint, database name, and verified Neon target identity inside the approved secret boundary; do not export or paste the value.

Neon inspection stopped before connecting because there is no authenticated Neon Console/API access or `NEON_API_KEY` in the current process, and the earlier guarded Neon connection was blocked by OS `EACCES`. Required next access is Neon project/branch read access plus an existing least-privilege, read-only SQL account delivered via the approved secret manager, and an execution context permitted to reach the Neon endpoint. Do not create a database role or relax sandbox/network controls as part of this read-only task.

For deployment and target evidence, provide only the Production branch/commit/deployment URL, variable names/scopes, and redacted non-secret database target metadata. Do not paste a connection string, username, password, token, or unredacted environment export into a report or chat.

## Phase 2 — Production database inspection

No Production SQL was run. All Production database counts below remain **unknown**:

| Requested measure | Production result |
| --- | --- |
| Total product rows and active/inactive or published/draft groups | Unknown |
| Active/inactive categories and departments | Unknown |
| Active/inactive brands | The current schema has no brand `active` column; `catalog_brands` has slug, name, country, description, and logo only (`server/db/schema.ts:4-10`). Total brand rows can be counted if access is granted; active/inactive is not represented in this schema. |
| Total variants and active/inactive variants | Unknown |
| Products with zero active/eligible variants | Unknown |
| Products whose category/department is absent or inactive in the app taxonomy | Unknown |
| Wellness product/variant approval states and current fingerprint validity | Unknown |
| Products passing every public eligibility condition | Unknown; the supplied observation is zero public Production products, not a verified database count. |
| Applied migration versions | Unknown |

### Approved read-only evidence procedure

An operator with approved Vercel and Neon access should use an existing read-only Production database role delivered through the approved secret manager. Establish the Production project, branch, and database from Vercel/Neon control planes **before connecting**. Do not create a role, change a setting, or use a write-capable app credential for this audit. Run read-only SQL in a transaction and roll it back:

```sql
BEGIN READ ONLY;

SELECT current_database() AS database_name,
       current_schema() AS schema_name,
       current_setting('neon.branch_id', true) AS neon_branch_id;

SELECT count(*) AS products_total,
       count(*) FILTER (WHERE coalesce((payload->>'active')::boolean, false)) AS products_active,
       count(*) FILTER (WHERE NOT coalesce((payload->>'active')::boolean, false)) AS products_inactive
FROM catalog_products;

SELECT count(*) AS variants_total,
       count(*) FILTER (WHERE coalesce((payload->>'active')::boolean, false)) AS variants_active,
       count(*) FILTER (WHERE NOT coalesce((payload->>'active')::boolean, false)) AS variants_inactive
FROM catalog_variants;

SELECT count(*) AS brand_rows FROM catalog_brands;

SELECT kind,
       count(*) AS stored_overrides,
       count(*) FILTER (WHERE coalesce((payload->>'active')::boolean, false)) AS active_overrides,
       count(*) FILTER (WHERE NOT coalesce((payload->>'active')::boolean, false)) AS inactive_overrides
FROM catalog_taxonomy
GROUP BY kind ORDER BY kind;

SELECT coalesce(record->>'status', 'missing') AS approval_status,
       count(*) AS variants
FROM catalog_verifications
GROUP BY 1 ORDER BY 1;

SELECT p.slug, p.category,
       count(v.id) AS variants_total,
       count(v.id) FILTER (WHERE coalesce((v.payload->>'active')::boolean, false)) AS variants_active
FROM catalog_products p
LEFT JOIN catalog_variants v ON v.product_id = p.id
GROUP BY p.id, p.slug, p.category
HAVING count(v.id) FILTER (WHERE coalesce((v.payload->>'active')::boolean, false)) = 0
ORDER BY p.slug;

ROLLBACK;
```

Notes on interpreting the results:

- `catalog_taxonomy` stores overrides, not necessarily every default taxonomy record. The application merges these overrides with `defaultTaxonomy()` (`server/modules/catalog/service.ts:56-64`). Thus override counts alone are not total category/department counts. Use the deployed authenticated Admin catalog response or the application taxonomy function to compare effective active taxonomy.
- Product categories are text codes and `catalog_products.category` has no database foreign key; the application resolves codes against its static category/department map (`server/db/schema.ts:23-30`; `server/modules/catalog/service.ts:24-27,102-112`). A robust “missing taxonomy” result must compare against the exact deployed commit's mapping and effective taxonomy, not just test a database FK.
- Brands have no active flag in this schema. A non-null product brand must reference an existing brand (the DB FK enforces this); a product with no brand is not excluded by the public query.
- Approval `status='approved'` alone does not prove Wellness eligibility. The application compares the current exact product/variant fingerprint and the approval via `isCurrentApproval` (`server/modules/catalog/service.ts:113-119`). Use the deployed code's read-only `GET /api/products` response as the authoritative list of currently eligible public products, and `GET /api/catalog` for effective public active taxonomy and visible brands (`server/app.ts:60-82`). Compare counts without exporting private sourcing evidence or customer records.
- `GET /api/products` reflects query eligibility, not every business launch-content requirement. Publication readiness also calls for human review of actual sourcing, label, price, stock, images, and bilingual content (`docs/CATALOG_PUBLICATION_READINESS.md:52-58`).

Run the same identity and aggregate checks against Neon Development using a separately confirmed branch and read-only credentials. Never infer branch identity from a hostname label or reuse the application's production credential. Compare aggregate counts and non-personal product slugs only.

## Phase 3 — Evidence-based root cause

### Confirmed source-level explanation

1. The local Development demo mode is deliberately disabled on Vercel, so the local 27 `neon-development-v1` fixture products cannot serve as the Production assortment.
2. The normal catalog seed creates 27 inactive drafts and planned slots, not eligible published products (`README.md:13`; `scripts/seed-catalog.ts:50-68`). Deployment build/start scripts do not themselves run that seed (`package.json:5-19`).
3. The public eligibility function filters inactive products, inactive/missing effective category or department taxonomy, fixture/demo records when not in their pinned Development mode, inactive/demo variants, Wellness variants lacking a current approval, and products left with zero visible variants (`server/modules/catalog/service.ts:102-137`).
4. Admin writes persist to the database configured for the deployment that received the authenticated Admin request. A Preview Admin save is not evidence of a Production save.
5. `publicCatalog()` returns an empty array without querying when `DATABASE_URL` is unset (`server/modules/catalog/service.ts:78-80`). Whether this is the active Production condition is unknown because Vercel environment names and overrides could not be inspected. A present but different `DATABASE_URL` may also point at a database with no eligible catalog; no Production target was available to test.

### Current best explanation and confidence

The strongest evidence-based explanation is **Production has no eligible commercial catalog data in the database read by the Production app**. This matches the empty public response and the dated Development commercial baseline, and the implementation is designed to hide drafts and development fixtures. The most likely data state is that approved commercial SKUs have not been created/activated/published in the Production database, or that Admin work was saved to a different deployment/database.

That is a **high-confidence source/workflow explanation but not a verified Production row-level root cause**. Until Production branch identity and read-only row counts are available, it is not possible to distinguish among: no Production product rows; draft-only rows; no active variants; inactive effective taxonomy; Production/Preview branch mismatch; an expired or fingerprint-mismatched Wellness approval; or a different app/deployment target. Missing migrations and failed imports are also unconfirmed; no production migration state or import logs were available.

The missing-`DATABASE_URL` empty-array path is another unresolved possibility. The actual Production variable name/override status is unknown. Therefore the exact root cause remains **not established**.

### Local vs Production vs fixtures

| Environment | Products | Commercial variants | Public visibility | Confidence |
| --- | --- | --- | --- | --- |
| Production | Supplied storefront observation: zero eligible public products. Database rows and exclusions unknown. | Unknown. | Empty state observed in previous audit; current deployed route not rechecked. | Storefront observation only; no database evidence. |
| Neon Development workspace | Historical audit: 27 drafts, 31 Pending sourcing plans, zero commercial variants and published commercial products before fixtures. | Zero commercial variants at that baseline. | No commercial products at that baseline. | Dated read-only report, not freshly queried now. |
| Neon Development fixture mode | Historical fixture run: 27 demo products and 31 demo variants. | 31 demo variants; they are explicitly tagged and development-only. | Visible on local Development with explicit endpoint/branch pins; excluded on Vercel. | Dated recorded verification and current source guard. |
| Local demo fixtures | They are generated/marked as demo records in an explicitly guarded development mode. | Synthetic fixture variants. | Visible only when demo mode and target pins permit. | Current source behavior; no local fixture reseed or database query performed. |

## Phase 4 — Safe, reversible remediation plan

This is a proposed plan only. No Production changes are authorized or performed by this document.

1. **Confirm the target first.** Match the Vercel Production deployment's branch/commit and redacted database target to the intended Neon Production branch. Separately identify Preview and Development. Record migration state read-only. Do not change environment variables or switch branches.
2. **Capture a recovery point.** Before any future approved catalog write, take/verify an authorized Neon restore point and export only the affected catalog records and taxonomy values through an approved secure process. Confirm the restore procedure. Keep credentials out of exports and logs.
3. **Use real commercial data only.** For each chosen existing draft, gather actual authorized supplier/SKU/pack, label, bilingual content/media, confirmed selling price, and available stock. Development demo data and synthetic fixture prices/images are not import sources.
4. **Repair taxonomy only if inspection proves it is inactive/missing.** Compare the app's effective active categories/departments against each product. Have an Owner review and make only the specific approved taxonomy changes. Do not bulk-enable taxonomy as a workaround.
5. **Create commercial variants through the supported workflow.** Complete the sourcing plan and have an Owner verify it. Register/select the actual brand. Create each exact SKU inactive first; do not copy a `DEMO-*` or `DEMO-NEON-*` identity. For Health & Wellness, submit and obtain separate current exact-SKU regulatory approval. Keep unverified products/SKUs inactive.
6. **Publish only after review.** Have an authorized Owner recheck evidence, price, stock, claims, imagery, and English/Arabic content; then activate the verified SKU and publish its product using the existing Admin flow. Do not use direct SQL to publish.
7. **Validate read-only.** Re-run the aggregate SQL, inspect the deployed public `GET /api/products` response in English and Arabic storefronts, and confirm each expected product has active product/category/department, at least one visible active variant, and current Wellness approval when required. Record exact target branch/commit and anonymized result counts.
8. **Rollback strategy.** If a published record is wrong, use the supported Admin flow to unpublish/deactivate the affected product/SKU and restore the captured pre-change taxonomy/product values. Do not delete SKUs, brands, or verification history. If a batch was transacted as one operation, stop on any unexpected result and use the approved Neon restore procedure rather than ad hoc SQL. Re-verify the public API after rollback.

## Exact access needed to finish

Provide an approved, read-only evidence path for all of the following:

1. Vercel project Viewer access, or a trusted operator's redacted export containing Production deployment URL, Git branch, commit SHA, and Production environment variable names plus only the non-secret database provider/project/branch/database metadata.
2. Neon Console read access to the exact Production branch and the Development branch, plus an existing read-only SQL login for each delivered through an approved secret manager. No credentials should be shared in this document or chat. The database role must not be able to write, run migrations, or change settings.
3. Confirmation of which Production/Preview deployment the Admin uses and access to the relevant deployment logs/audit evidence, with secrets and personal/customer data redacted.
4. A current anonymous Production storefront URL if a fresh runtime response check is expected. The repository does not contain a configured Production origin, and no deployed URL was available to this task.

Until those items are available and Production read-only counts/eligibility results are recorded, keep this investigation **open**. Do not mark the exact root cause confirmed.
