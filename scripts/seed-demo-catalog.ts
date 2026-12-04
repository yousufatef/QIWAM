import { randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { Pool } from 'pg'
import { launchAssortment, plannedVariants } from '../config/assortment.ts'
import { categories, defaultTaxonomy } from '../config/catalog.ts'
import { demoBrandSlug, demoSkuPrefix, loopbackDemoEnabled } from '../config/demo.ts'
import type { AttributeValue, Image, Measure, Product } from '../lib/catalog/types.ts'

const title = { en: 'Qawam Demo', ar: 'قوام التجريبي' }
const description = {
  en: 'An illustrative product preview for development. The pack, price and availability are examples.',
  ar: 'عرض توضيحي للمنتج لأغراض التطوير. العبوة والسعر والتوفر بيانات تجريبية.',
}
const demoAttributes: Record<string, Record<string, AttributeValue>> = {
  'gentle-hydrating': { skinType: ['dry', 'sensitive'] },
  'gentle-foaming': { skinType: ['oily', 'combination'] },
  'hydrating-sunscreen': { finish: 'hydrating' },
  'matte-sunscreen': { finish: 'matte' },
  'detangling-conditioner': { useMode: 'rinse-out' },
  'leave-in-cream': { useMode: 'leave-in' },
  deodorant: { underarmFunction: 'odor' },
  antiperspirant: { underarmFunction: 'sweat' },
}

function demoPack(type: string, category: string, department: string, packTarget?: string): Measure {
  if (packTarget?.endsWith(' kg')) return { amount: Number.parseFloat(packTarget), unit: 'kg' }
  if (packTarget?.endsWith(' g')) return { amount: Number.parseFloat(packTarget), unit: 'g' }
  if (department === 'sports-supplements') return { amount: 300, unit: 'g' }
  if (department === 'health-wellness') return { amount: 30, unit: 'count' }
  if (type === 'cleansing-bar') return { amount: 90, unit: 'g' }
  if (category === 'face-serums') return { amount: 30, unit: 'mL' }
  if (category === 'facial-sunscreens' || category === 'underarm-care') return { amount: 50, unit: 'mL' }
  return { amount: 200, unit: 'mL' }
}

async function seed() {
  if (!loopbackDemoEnabled()) {
    throw new Error('Set NODE_ENV=development, QAWAM_DEMO_CATALOG=1 and DATABASE_URL for a disposable qawam_demo_ database on 127.0.0.1.')
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  try {
    await migrate(drizzle(pool), { migrationsFolder: 'server/db/migrations' })
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query('select pg_advisory_xact_lock(20261203, 1)')
      for (const record of defaultTaxonomy()) {
        await client.query('insert into catalog_taxonomy (key, kind, payload) values ($1, $2, $3) on conflict (key) do nothing',
          [record.kind + ':' + record.code, record.kind, record])
      }
      for (const [code, category] of Object.entries(categories)) {
        await client.query('insert into catalog_categories (code, "optionalAttributes") values ($1, $2) on conflict (code) do nothing',
          [code, JSON.stringify(category.optional)])
      }
      await client.query('insert into catalog_brands (slug, name, description) values ($1, $2, $3) on conflict (slug) do nothing',
        [demoBrandSlug, title, description])
      for (const [sortOrder, template] of launchAssortment.entries()) {
        const { type, category, department } = template
        const wellness = department === 'health-wellness'
        const plans = plannedVariants({ slug: type, category, type }) ?? []
        const images: Image[] = [{ url: '/demo/' + department + '.webp', alt: {
          en: 'Illustrative demo packaging', ar: 'عبوة تجريبية توضيحية',
        } }]
        const product: Omit<Product, 'id' | 'slug' | 'category' | 'brand' | 'variants'> = {
          type, title: template.title, description, attributes: demoAttributes[type] ?? {}, images, facts: [],
          goals: [], featured: ['whey-concentrate-blend', 'gentle-hydrating', 'everyday-shampoo', 'body-lotion'].includes(type),
          imported: false, active: !wellness, plannedVariants: plans, sortOrder, createdAt: new Date().toISOString(),
        }
        await client.query('insert into catalog_products (id, slug, category, brand, payload) values ($1, $2, $3, $4, $5) on conflict (slug) do nothing',
          [randomUUID(), type, category, demoBrandSlug, product])
        const { rows: [row] } = await client.query<{ id: string; brand: string; category: string }>(
          'select id, brand, category from catalog_products where slug=$1', [type])
        if (row.brand !== demoBrandSlug || row.category !== category) throw new Error('Demo product conflicts with an existing record: ' + type)
        await client.query(`update catalog_products set payload=jsonb_set(payload, '{images}', $2)
          where id=$1 and payload->'images'='[]'::jsonb`, [row.id, JSON.stringify(images)])
        for (const [index, plan] of plans.entries()) {
          const price = department === 'sports-supplements' ? 650 + index * 150 : 150 + (sortOrder % 7) * 50
          const sku = demoSkuPrefix + plan.key.toUpperCase()
          const pack = demoPack(type, category, department, plan.packTarget)
          await client.query('insert into catalog_variants (id, product_id, sku, payload) values ($1, $2, $3, $4) on conflict (sku) do nothing',
            [randomUUID(), row.id, sku, {
              pack, flavor: plan.flavor, launchSlot: plan.key, price, images: [], sortOrder: index,
              stock: wellness || type === 'whey-concentrate-blend' && index === 3 ? 0 : 12, active: !wellness,
              compareAt: type === 'whey-concentrate-blend' && index === 0 ? 800 : undefined,
            }])
          const { rows: [variant] } = await client.query<{ product_id: string }>('select product_id from catalog_variants where sku=$1', [sku])
          if (variant.product_id !== row.id) throw new Error('Demo variant conflicts with an existing record: ' + sku)
        }
      }
      await client.query(`update delivery_zones set fee=case when code='cairo' then 65 else 80 end, "daysMin"=2, "daysMax"=4, active=true
        where code in ('cairo', 'giza') and not active and fee is null`)
      await client.query('commit')
      console.log('Demo catalog seeded: 27 product templates and 31 test variants. Four wellness previews are unavailable to order.')
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally { client.release() }
  } finally { await pool.end() }
}

seed().catch(error => {
  console.error(error instanceof Error && !('code' in error) ? error.message : 'Demo catalog setup failed.')
  process.exitCode = 1
})
