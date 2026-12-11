import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { productTemplates } from '../config/product-templates.ts'

class SeedError extends Error {}

async function main() {
  try { process.loadEnvFile('.env.local') } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error
  }
  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new SeedError('DATABASE_URL is required')
  if (process.env.NODE_ENV === 'production' || process.env.VERCEL_ENV === 'production') throw new SeedError('This command is intended for Preview')
  const pool = new Pool({ connectionString, connectionTimeoutMillis: 12000 })
  try {
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query('select pg_advisory_xact_lock(20261203, 1)')
      const before = await client.query('select count(*)::int as products from catalog_products')
      const inserted = { drafts: 0 }
      const { rows: availableTypes } = await client.query<{ category: string; code: string }>('select category, code from catalog_category_types')
      for (const [sortOrder, template] of productTemplates.entries()) {
        if (!availableTypes.some(row => row.category === template.category && row.code === template.type)) continue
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
            status: 'draft',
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

  function stdout(before: unknown, inserted: { drafts: number }) {
    console.log(JSON.stringify({
      before,
      inserted,
      productTemplates: productTemplates.length,
    }))
  }
}

main().catch((error: unknown) => {
  const code = error instanceof Error && 'code' in error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code) ? ' (' + error.code + ')' : ''
  console.error(error instanceof SeedError ? error.message : 'Catalog seed failed' + code)
  process.exitCode = 1
})
