# Qawam

The storefront is available at `/` in English and `/ar` in Arabic. The catalog editor is at `/admin`.

## Local setup

1. Use Node.js 22 or later and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set `DATABASE_URL` to the pooled Neon **preview** connection string, `ADMIN_JWT_SECRET` to a secret of at least 32 random characters, and `NEXT_PUBLIC_SITE_URL` to the storefront origin. Keep `NEXT_PUBLIC_INDEXABLE` disabled in preview.
3. Run `npm run db:migrate` against the preview database.
4. Run `npm run db:create-admin -- owner@example.com Owner owner` and enter the password at the hidden prompt.
5. Run `npm run dev`. Browse the catalog or sign in to the admin.

Run `npm run db:seed-catalog` against Preview to create the five departments, 18 categories, category attribute assignments, and 27 inactive product drafts with their approved option plans. Re-running the seed preserves existing records. The product editor tracks 31 planned slots while exact SKU identities, packs, prices, inventory, and label data are sourced. The public catalog starts empty.

If an owner was provisioned with a temporary password for automated verification, run `npm run db:set-owner-password -- <owner-email>` in a local terminal connected to Preview. The command reads the new password at a hidden prompt and revokes existing sessions for that account.

## Populated development storefront

Create a disposable PostgreSQL database on `127.0.0.1` with a name beginning with `qawam_demo_`. Set the following in the terminal session for this server. Use the URL of that database and a dedicated local signing secret of at least 32 random characters.

| Variable | Development value |
| --- | --- |
| `NODE_ENV` | `development` |
| `DATABASE_URL` | The disposable loopback database URL |
| `QAWAM_DEMO_CATALOG` | `1` |
| `ADMIN_JWT_SECRET` | A separate local test secret |
| `NEXT_PUBLIC_SITE_URL` | `http://127.0.0.1:3187` |
| `NEXT_PUBLIC_INDEXABLE` | `false` |

Run `npm run db:seed-demo`, then `npm run dev -- --hostname 127.0.0.1 --port 3187`. The seed applies the existing migrations to the disposable database and inserts the approved 27 templates and 31 sample variants. Rerunning it preserves existing test inventory and orders. The isolated demo checkout uses example Cairo and Giza shipping rates. The storefront labels prices, images, stock and orders as examples. The four Health & Wellness products appear as non-purchasable previews and retain inactive variants with no regulatory approvals.

## Catalog operations

- Editors can prepare product drafts, record SKU data, and submit verification evidence. Owners manage optional category attributes and approve Health & Wellness evidence.
- Record supplier details and review evidence in Admin → Variant Plans. See the [catalog sourcing workflow](docs/CATALOG_SOURCING.md) for permissions, validation, and CSV import.
- For Health & Wellness, save the exact SKU as inactive, submit its Egyptian-market evidence, have an owner approve it, then activate the SKU and publish its product. Changes to the reviewed identity, label, warnings, or claims require review again. Expired, rejected, and superseded approvals fail closed in the storefront and bag validation.
- `POST /api/admin/products/import` accepts `{ dryRun, items: [{ product, version }] }` from authenticated admins with the catalog CSRF header. Dry runs apply the same validation and roll back. Real imports are transactional and enforce the same SKU approval rules.
- The storefront reads current eligibility from PostgreSQL. Bag validation checks eligible variants, prices, and quantities. The COD checkout rechecks the reviewed quote and deducts finite stock in the order transaction.
- Apply the additive COD migration before exposing checkout or admin orders. It creates all 27 delivery zones in a disabled state. In Admin → Delivery zones, enter a verified fee and delivery window and enable each serviceable governorate. See [commerce architecture](docs/COMMERCE_ARCHITECTURE.md) for the lifecycle, schema, and release steps.
- For PostgreSQL integration tests, apply the migrations to a disposable database whose name starts with `qawam_commerce_` on `127.0.0.1`, set `QAWAM_COMMERCE_TEST_DATABASE_URL` to that database, and run `npm test`. This suite writes synthetic catalog and order records. Regular unit tests run without the integration connection.

## Neon development catalog on port 3000

The Neon test fixtures are a separate mode from the loopback catalog. Local development exposes them with `QAWAM_NEON_DEMO=1` and the approved endpoint and branch fingerprints in the ignored `.env.local`. To show these same test records on a Vercel production deployment, set `QAWAM_NEON_DEMO=1`, `QAWAM_NEON_DEMO_VERCEL=1`, `QAWAM_NEON_DEMO_TARGET`, and `QAWAM_NEON_DEMO_BRANCH` in that Vercel environment. The endpoint fingerprint must match its `DATABASE_URL`; the seed checks the branch reported by Neon before migrating or writing. Test-mode Vercel storefronts show a preview notice, are excluded from indexing, and cannot place orders.

- Run `npm run db:seed-neon-demo` to create or check the fixtures. The command applies the existing migrations, uses the original 27 draft records and 31 plans, and records the original draft values and all generated identities in a development registry.
- Browse [English](http://localhost:3000/products), [Arabic](http://localhost:3000/ar/products), and [Admin](http://localhost:3000/admin/products). Development mode permits a server quote with illustrative Cairo or Giza shipping and blocks order placement. Sample shipping rates stay outside the database’s real delivery settings.
- To verify cleanup without committing it, run `npm run db:seed-neon-demo -- --check-cleanup`. To restore the original drafts and remove registered fixture variants, brands and regulatory fixtures, run `npm run db:cleanup-neon-demo`. Cleanup refuses to overwrite later draft edits or remove variants referenced by orders or verification history. It leaves the commerce migration in place. After cleanup, remove the three `QAWAM_NEON_DEMO*` settings from `.env.local` and restart the development server if it has not reloaded its environment.

## Verification

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Migration generation is available via `npm run db:generate`. Without a database connection, the storefront renders an empty catalog. Authenticated editing and publication require the migrated preview connection.
