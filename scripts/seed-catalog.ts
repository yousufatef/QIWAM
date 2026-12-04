import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { launchAssortment, plannedVariants } from '../config/assortment.ts'
import { categories, defaultTaxonomy } from '../config/catalog.ts'

class SeedError extends Error {}

async function main() {
  try { process.loadEnvFile('.env.local') } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error
  }
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new SeedError('DATABASE_URL is required')
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') throw new SeedError('This command is intended for Preview')
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 12000 })
  const taxonomy = defaultTaxonomy()
  try {
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query('select pg_advisory_xact_lock(20261203, 1)')
      const before = await client.query('select (select count(*)::int from catalog_taxonomy) as taxonomy, (select count(*)::int from catalog_categories) as assignments, (select count(*)::int from catalog_products) as products, (select count(*)::int from catalog_variants) as variants, (select count(*)::int from catalog_brands) as brands')
      const inserted = { taxonomy: 0, assignments: 0, drafts: 0 }
      for (const record of taxonomy) {
        const result = await client.query(
          'insert into catalog_taxonomy (key, kind, payload) values ($1, $2, $3) on conflict (key) do nothing',
          [record.kind + ':' + record.code, record.kind, record],
        )
        inserted.taxonomy += result.rowCount ?? 0
      }
      for (const [code, category] of Object.entries(categories)) {
        const result = await client.query(
          'insert into catalog_categories (code, "optionalAttributes") values ($1, $2::jsonb) on conflict (code) do nothing',
          [code, JSON.stringify(category.optional)],
        )
        inserted.assignments += result.rowCount ?? 0
      }
      for (const [sortOrder, template] of launchAssortment.entries()) {
        const existing = await client.query<{ category: string; type: string }>(
          "select category, payload->>'type' as type from catalog_products where slug = $1",
          [template.type],
        )
        const row = existing.rows[0]
        if (row) {
          if (row.category !== template.category || row.type !== template.type) {
            throw new SeedError('An existing product uses an approved template slug with a different category or type: ' + template.type)
          }
          continue
        }
        await client.query(
          'insert into catalog_products (id, slug, category, payload) values ($1, $2, $3, $4)',
          [randomUUID(), template.type, template.category, {
            type: template.type,
            title: template.title,
            description: { en: '', ar: '' },
            images: [],
            goals: [],
            attributes: {},
            facts: [],
            featured: false,
            imported: false,
            active: false,
            plannedVariants: plannedVariants({ slug: template.type, category: template.category, type: template.type }),
            sortOrder,
            createdAt: new Date().toISOString(),
          }],
        )
        inserted.drafts++
      }
      await client.query('commit')
      stdout(before.rows[0], inserted)
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally { client.release() }
  } finally { await pool.end() }

  function stdout(before: unknown, inserted: { taxonomy: number; assignments: number; drafts: number }) {
    console.log(JSON.stringify({
      before,
      inserted,
      approvedDepartments: taxonomy.filter(record => record.kind === 'department').length,
      approvedCategories: Object.keys(categories).length,
      approvedTemplates: launchAssortment.length,
      plannedVariants: launchAssortment.reduce((sum, template) => sum + template.variants.length, 0),
    }))
  }
}

main().catch((error: unknown) => {
  const code = error instanceof Error && 'code' in error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? ' (' + error.code + ')' : ''
  console.error(error instanceof SeedError ? error.message : 'Catalog seed failed' + code)
  process.exitCode = 1
})
