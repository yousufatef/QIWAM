import { createHash } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool, type PoolClient } from 'pg'
import { launchAssortment, plannedVariants } from '../config/assortment.ts'
import { copy, departments } from '../config/catalog.ts'
import { demoPin, neonDemoEnabled, neonFixture } from '../config/demo.ts'
import { validateProduct } from '../lib/catalog/rules.ts'
import type { Product, Verification } from '../lib/catalog/types.ts'
import { productFingerprint } from '../server/modules/catalog/verification.ts'
import { fixtureProduct } from './neon-demo-fixtures.ts'

type Draft = { id: string; slug: string; brand: string | null; category: string; version: number; payload: Omit<Product, 'id' | 'slug' | 'category' | 'brand' | 'variants'> }
type Backup = { original: Draft; fixtureBrand: string; fixturePayload: Draft['payload'] }
type CreatedVariant = { id: string; sku: string; productId: string }
type Manifest = { backups: Backup[]; variants: CreatedVariant[]; brands: string[]; approvals: string[] }
class FixtureError extends Error {}

function fixtureId(key: string) {
  const bytes = createHash('sha256').update(neonFixture + ':' + key).digest().subarray(0, 16)
  bytes[6] = (bytes[6] & 15) | 80
  bytes[8] = (bytes[8] & 63) | 128
  const hex = bytes.toString('hex')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}

async function confirmBranch(client: PoolClient) {
  const { rows: [target] } = await client.query<{ branch: string | null; schema: string }>(
    "select current_setting('neon.branch_id',true) as branch, current_schema() as schema")
  if (!target.branch || demoPin(target.branch) !== process.env.QAWAM_NEON_DEMO_BRANCH || target.schema !== 'public') {
    throw new FixtureError('The connected Neon branch or schema does not match the configured development target.')
  }
}

async function verifyManifest(client: PoolClient, manifest: Manifest) {
  const { rows: [counts] } = await client.query<{ products: number; variants: number; brands: number; approvals: number }>(
    `select
      (select count(*)::int from catalog_products where id=any($1::uuid[]) and payload->>'demoFixture'=$4) as products,
      (select count(*)::int from catalog_variants v
        join jsonb_to_recordset($2::jsonb) as seed(id uuid, sku text, "productId" uuid)
          on v.id=seed.id and v.sku=seed.sku and v.product_id=seed."productId"
        where v.payload->>'demoFixture'=$4) as variants,
      (select count(*)::int from catalog_brands where slug=any($3::text[])) as brands,
      (select count(*)::int from catalog_verifications where "variant_id"=any($5::uuid[]) and record->>'fixture'=$4) as approvals`,
    [manifest.backups.map(item => item.original.id), JSON.stringify(manifest.variants), manifest.brands, neonFixture, manifest.approvals])
  if (counts.products !== manifest.backups.length || counts.variants !== manifest.variants.length ||
      counts.brands !== manifest.brands.length || counts.approvals !== manifest.approvals.length) {
    throw new FixtureError('Fixture ownership or record count changed. Review the registry before proceeding.')
  }
  return counts
}

async function prepare(client: PoolClient): Promise<Manifest> {
  const { rows } = await client.query<Draft>('select id, slug, category, brand, version, payload from catalog_products order by slug for update')
  const { rows: [counts] } = await client.query<{ variants: number; brands: number; approvals: number }>(
    'select (select count(*)::int from catalog_variants) variants,(select count(*)::int from catalog_brands) brands,(select count(*)::int from catalog_verifications) approvals')
  if (rows.length !== launchAssortment.length || counts.variants || counts.brands || counts.approvals) {
    throw new FixtureError('The expected draft-only baseline changed. No catalog records were seeded.')
  }
  const { rows: taxonomy } = await client.query<{ key: string }>("select key from catalog_taxonomy where payload->>'active'='true'")
  const active = new Set(taxonomy.map(record => record.key))
  const { rows: assignments } = await client.query<{ code: string; optionalAttributes: string[] }>('select code, "optionalAttributes" from catalog_categories')
  const manifest: Manifest = { backups: [], variants: [], brands: [], approvals: [] }
  for (const [code, label] of Object.entries(departments)) {
    const slug = 'qawam-demo-' + code
    await client.query('insert into catalog_brands (slug,name,description) values ($1,$2,$3)', [
      slug, copy('Demo · ' + label.en, 'تجريبي · ' + label.ar),
      copy('Synthetic development brand. No supplier relationship.', 'علامة تجريبية للتطوير دون علاقة بأي مورد.'),
    ])
    manifest.brands.push(slug)
  }
  for (const template of launchAssortment) {
    const original = rows.find(row => row.slug === template.type)
    if (!original || original.category !== template.category || original.payload.type !== template.type ||
        original.brand !== null || original.payload.active ||
        original.payload.title.en !== template.title.en || original.payload.title.ar !== template.title.ar ||
        !active.has('department:' + template.department) || !active.has('category:' + template.category)) {
      throw new FixtureError('Draft or taxonomy does not match the approved assortment: ' + template.type)
    }
    const plans = original.payload.plannedVariants
    const approved = plannedVariants({ slug: template.type, category: template.category, type: template.type })
    if (!plans || !approved || plans.length !== approved.length || plans.some((plan, index) =>
      plan.sourcing || plan.key !== approved[index].key || plan.flavor !== approved[index].flavor || plan.packTarget !== approved[index].packTarget)) {
      throw new FixtureError('Sourcing plans are different from the unsourced baseline: ' + template.type)
    }
    const product = fixtureProduct({ ...original.payload, id: original.id, slug: original.slug, category: original.category, variants: [] },
      template.department, plans.map(plan => fixtureId(plan.key)))
    const problems = validateProduct(product, assignments.find(item => item.code === product.category)?.optionalAttributes ?? [])
    if (problems.length) throw new FixtureError(product.slug + ': ' + problems.join(', '))
    const { id, slug, category, brand, variants, ...payload } = product
    if (!brand || slug !== template.type || category !== template.category) throw new FixtureError('Invalid fixture identity.')
    await client.query('update catalog_products set payload=$2, brand=$3, version=version+1 where id=$1', [id, payload, brand])
    manifest.backups.push({ original, fixtureBrand: brand, fixturePayload: payload })
    for (const variant of variants) {
      const { id: variantId, sku, ...variantPayload } = variant
      await client.query('insert into catalog_variants (id,product_id,sku,payload) values ($1,$2,$3,$4)', [variantId, id, sku, variantPayload])
      manifest.variants.push({ id: variantId, sku, productId: id })
      if (template.department !== 'health-wellness') continue
      const approval: Verification = {
        variantId, fingerprint: productFingerprint(product, variant), status: 'approved', fixture: neonFixture,
        classification: 'TEST ONLY · synthetic regulatory fixture', authorization: 'TEST ONLY · no actual authorization',
        labelReference: 'TEST ONLY · illustrative label data', warnings: 'Not regulatory evidence or a consumer product.',
        allowedClaims: 'No commercial claims are authorized by this fixture.', channelEvidence: 'Development storefront only.',
      }
      await client.query('insert into catalog_verifications (variant_id,record) values ($1,$2)', [variantId, approval])
      manifest.approvals.push(variantId)
    }
  }
  return manifest
}

async function cleanup(client: PoolClient, manifest: Manifest) {
  const counts = await verifyManifest(client, manifest)
  const variantIds = manifest.variants.map(variant => variant.id)
  const { rows: [refs] } = await client.query<{ referenced: boolean }>(`select
    (exists (select 1 from commerce_order_items where "variantId"=any($1::uuid[])) or
      exists (select 1 from catalog_verification_history where variant_id=any($1::uuid[])) or
      exists (select 1 from catalog_verifications where variant_id=any($1::uuid[]) and
        (record->>'fixture' is distinct from $2 or not (variant_id=any($3::uuid[]))))) as referenced`,
    [variantIds, neonFixture, manifest.approvals])
  if (refs.referenced) throw new FixtureError('Fixture variants have later order or verification records. Cleanup refused without deleting anything.')
  for (const backup of manifest.backups) {
    const result = await client.query(`update catalog_products set brand=$2,payload=$3,version=version+1
      where id=$1 and brand=$4 and payload=$5 and slug=$6 and category=$7`,
    [backup.original.id, backup.original.brand, backup.original.payload, backup.fixtureBrand, backup.fixturePayload,
      backup.original.slug, backup.original.category])
    if (result.rowCount !== 1) throw new FixtureError('A draft was edited after seeding. Cleanup refused to avoid losing changes: ' + backup.original.slug)
  }
  await client.query("delete from catalog_verifications where variant_id=any($1::uuid[]) and record->>'fixture'=$2", [manifest.approvals, neonFixture])
  await client.query("delete from catalog_variants where id=any($1::uuid[]) and payload->>'demoFixture'=$2", [variantIds, neonFixture])
  await client.query('delete from catalog_brands where slug=any($1::text[])', [manifest.brands])
  await client.query('delete from qawam_neon_demo_registry where id=$1', [neonFixture])
  return counts
}

async function main() {
  if (!process.env.NODE_ENV) Object.assign(process.env, { NODE_ENV: 'development' })
  process.loadEnvFile('.env.local')
  const command = process.argv[2]
  if (command && command !== '--cleanup' && command !== '--check-cleanup') throw new FixtureError('Unknown fixture command.')
  const remove = Boolean(command)
  const preview = command === '--check-cleanup'
  if (!neonDemoEnabled()) throw new FixtureError('Explicit Neon development opt-in and matching endpoint/branch pins are required.')
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 })
  try {
    const check = await pool.connect()
    try { await confirmBranch(check) } finally { check.release() }
    if (!remove) await migrate(drizzle(pool), { migrationsFolder: 'server/db/migrations' })
    const client = await pool.connect()
    try {
      await client.query('begin')
      await confirmBranch(client)
      await client.query('select pg_advisory_xact_lock(20261203, 1)')
      const { rows: [registry] } = await client.query<{ exists: boolean }>(
        "select to_regclass('public.qawam_neon_demo_registry') is not null as exists")
      if (!registry.exists) {
        if (remove) { await client.query('rollback'); console.log('No fixture registry. No records changed.'); return }
        await client.query('create table qawam_neon_demo_registry (id text primary key, manifest jsonb not null)')
      }
      const { rows: [saved] } = await client.query<{ manifest: Manifest }>('select manifest from qawam_neon_demo_registry where id=$1', [neonFixture])
      if (remove && !saved) { await client.query('rollback'); console.log('No fixture seed. No records changed.'); return }
      const manifest = saved?.manifest ?? await prepare(client)
      if (!saved) await client.query('insert into qawam_neon_demo_registry (id,manifest) values ($1,$2)', [neonFixture, manifest])
      const counts = remove ? await cleanup(client, manifest) : await verifyManifest(client, manifest)
      await client.query(preview ? 'rollback' : 'commit')
      console.log(JSON.stringify({ action: preview ? 'verified cleanup and rolled it back' :
        remove ? 'restored original drafts and removed fixtures' : saved ? 'verified existing fixtures' : 'seeded fixtures', ...counts }))
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally { client.release() }
  } finally { await pool.end() }
}

main().catch(error => {
  console.error(error instanceof FixtureError ? error.message : 'Neon development fixture operation failed' +
    (typeof error?.code === 'string' ? ' (' + error.code + ')' : ''))
  process.exitCode = 1
})
