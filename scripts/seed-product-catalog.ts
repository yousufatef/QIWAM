import { randomUUID } from 'node:crypto'
import type { PoolClient } from 'pg'
import { attributes, categories, copy, departments, flavorLabels } from '../config/catalog.ts'
import { productTemplates } from '../config/product-templates.ts'
import type { Image, Measure, Product, Variant } from '../lib/catalog/types.ts'
import { validateProduct } from '../lib/catalog/rules.ts'
import {
  CatalogMaintenanceError,
  confirmCatalogAction,
  connectCatalogMaintenance,
  requireCatalogTables,
} from './catalog-maintenance.ts'

const demoBrandSlug = 'qawam-demo'
const demoSkuPrefix = 'DEMO-'
const sampleTitle = copy('Qawam Demo', 'قوام التجريبي')
const sampleDescription = copy(
  'Illustrative development seed. Product details, pack, and price are examples and are not verified retail information.',
  'بيانات توضيحية للتطوير. تفاصيل المنتج والعبوة والسعر أمثلة وليست معلومات بيع معتمدة.',
)
const imageAlt = copy('Illustrative demo packaging', 'عبوة تجريبية توضيحية')
const wellnessDepartments = new Set(['health-wellness'])

function sameCopy(actual: Record<string, string> | null, expected: Record<string, string>) {
  return actual?.en === expected.en && actual.ar === expected.ar
}

const tableNames = [
  'catalog_brands',
  'catalog_departments',
  'catalog_category_definitions',
  'catalog_category_types',
  'catalog_attribute_definitions',
  'catalog_category_attributes',
  'catalog_categories',
  'catalog_taxonomy',
  'catalog_slugs',
  'catalog_products',
  'catalog_variants',
]

function demoPack(type: string, category: string, department: string): Measure {
  if (department === 'sports-supplements') return { amount: 300, unit: 'g' }
  if (department === 'health-wellness') return { amount: 30, unit: 'count' }
  if (type === 'cleansing-bar') return { amount: 90, unit: 'g' }
  if (category === 'face-serums') return { amount: 30, unit: 'mL' }
  if (category === 'facial-sunscreens' || category === 'underarm-care') return { amount: 50, unit: 'mL' }
  return { amount: 200, unit: 'mL' }
}

function demoFlavor(type: string) {
  if (type === 'creatine-monohydrate') return 'unflavored'
  if (['caffeinated-powder', 'bcaa-powder'].includes(type)) return 'fruit-punch'
  if (['whey-concentrate-blend', 'whey-isolate', 'mass-gainer-powder'].includes(type)) return 'chocolate'
}

async function seedTaxonomy(client: PoolClient) {
  const allAttributes = {
    ...attributes,
    flavor: { label: copy('Flavor', 'النكهة'), kind: 'single' as const, choices: flavorLabels },
  }
  for (const [code, definition] of Object.entries(allAttributes)) {
    const choices = 'choices' in definition ? definition.choices ?? null : null
    const unit = 'unit' in definition ? definition.unit ?? null : null
    await client.query(
      `insert into public.catalog_attribute_definitions (code, label, kind, choices, unit)
       values ($1, $2, $3, $4, $5) on conflict (code) do nothing`,
      [code, definition.label, definition.kind, choices, unit],
    )
  }

  for (const [sortOrder, [code, label]] of Object.entries(departments).entries()) {
    await client.query(
      'insert into public.catalog_departments (code, label, "sortOrder") values ($1, $2, $3) on conflict (code) do nothing',
      [code, label, sortOrder],
    )
    await client.query(
      "insert into public.catalog_slugs (kind, slug, department) values ('department', $1, $1) on conflict do nothing",
      [code],
    )
    await client.query(
      'insert into public.catalog_taxonomy (key, kind, payload) values ($1, $2, $3) on conflict (key) do nothing',
      ['department:' + code, 'department', { code, kind: 'department', label, sortOrder, active: true }],
    )
  }

  for (const [sortOrder, [code, definition]] of Object.entries(categories).entries()) {
    const policy = {
      facts: definition.facts,
      serving: definition.serving,
      flavor: definition.flavor,
      pack: true,
      wellness: wellnessDepartments.has(definition.department),
    }
    await client.query(
      `insert into public.catalog_category_definitions (code, department, label, "sortOrder", active, policy)
       values ($1, $2, $3, $4, true, $5) on conflict (code) do nothing`,
      [code, definition.department, definition.label, sortOrder, policy],
    )
    await client.query(
      'insert into public.catalog_categories (code, "optionalAttributes") values ($1, $2) on conflict (code) do nothing',
      [code, JSON.stringify(definition.optional)],
    )
    await client.query(
      "insert into public.catalog_slugs (kind, slug, category) values ('category', $1, $1) on conflict do nothing",
      [code],
    )
    await client.query(
      'insert into public.catalog_taxonomy (key, kind, payload) values ($1, $2, $3) on conflict (key) do nothing',
      ['category:' + code, 'category', {
        code, kind: 'category', label: definition.label, department: definition.department, sortOrder, active: true,
      }],
    )
    for (const [type, title] of Object.entries(definition.types)) {
      await client.query(
        'insert into public.catalog_category_types (category, code, label) values ($1, $2, $3) on conflict do nothing',
        [code, type, title],
      )
    }
    for (const [required, codes] of [[true, definition.required], [false, definition.optional]] as const) {
      for (const [attributeOrder, attribute] of codes.entries()) {
        await client.query(
          `insert into public.catalog_category_attributes (category, attribute, scope, required, "sortOrder")
           values ($1, $2, 'product', $3, $4) on conflict do nothing`,
          [code, attribute, required, attributeOrder],
        )
      }
    }
  }

}

async function seedProducts(client: PoolClient) {
  const { rows: [existingBrand] } = await client.query<{ name: Record<string, string>; description: Record<string, string> | null }>(
    'select name, description from public.catalog_brands where slug = $1',
    [demoBrandSlug],
  )
  if (existingBrand && (!sameCopy(existingBrand.name, sampleTitle) ||
      !sameCopy(existingBrand.description, sampleDescription))) {
    throw new CatalogMaintenanceError('Existing demo brand conflicts with the approved seed template.')
  }
  if (!existingBrand) {
    await client.query(
      `insert into public.catalog_brands (slug, name, description, active)
       values ($1, $2, $3, true)`,
      [demoBrandSlug, sampleTitle, sampleDescription],
    )
  }
  await client.query(
    "insert into public.catalog_slugs (kind, slug, brand) values ('brand', $1, $1) on conflict do nothing",
    [demoBrandSlug],
  )

  let productsInserted = 0
  let variantsInserted = 0
  for (const [sortOrder, template] of productTemplates.entries()) {
    const image: Image = {
      url: '/demo/' + template.department + '.webp',
      alt: imageAlt,
    }
    const product: Omit<Product, 'id' | 'slug' | 'category' | 'brand' | 'variants'> = {
      type: template.type,
      title: template.title,
      description: sampleDescription,
      images: [image],
      goals: [],
      attributes: {},
      facts: [],
      featured: false,
      imported: false,
      active: false,
      status: 'draft',
      sortOrder,
      createdAt: new Date().toISOString(),
    }
    const { rows: [insertedProduct] } = await client.query<{ id: string }>(
      `insert into public.catalog_products (id, slug, category, brand, payload)
       values ($1, $2, $3, $4, $5)
       on conflict (slug) do nothing
       returning id`,
      [randomUUID(), template.type, template.category, demoBrandSlug, product],
    )
    if (insertedProduct) productsInserted++

    const { rows: [storedProduct] } = await client.query<{
      id: string
      category: string
      brand: string | null
      type: string
    }>(
      "select id, category, brand, payload->>'type' as type from public.catalog_products where slug = $1",
      [template.type],
    )
    if (!storedProduct || storedProduct.category !== template.category ||
        storedProduct.brand !== demoBrandSlug || storedProduct.type !== template.type) {
      throw new CatalogMaintenanceError('Existing product conflicts with the approved seed template: ' + template.type)
    }

    const sku = demoSkuPrefix + template.type.toUpperCase()
    const pack = demoPack(template.type, template.category, template.department)
    const wellness = wellnessDepartments.has(template.department)
    const variant: Omit<Variant, 'id' | 'sku'> = {
      pack,
      packCount: wellness ? pack.amount : undefined,
      flavor: demoFlavor(template.type),
      price: template.department === 'sports-supplements' ? 650 : 150 + (sortOrder % 7) * 50,
      stock: 0,
      images: [],
      sortOrder: 0,
      active: false,
      status: 'inactive',
    }
    const problems = validateProduct({
      ...product,
      id: 'seed-product',
      slug: template.type,
      category: template.category,
      brand: demoBrandSlug,
      variants: [{ ...variant, id: 'seed-variant', sku }],
    }, categories[template.category].optional)
    if (problems.length) {
      throw new CatalogMaintenanceError(`Seed template ${template.type} failed catalog validation: ${problems.join(', ')}`)
    }
    const { rows: [insertedVariant] } = await client.query<{ id: string }>(
      `insert into public.catalog_variants (id, product_id, sku, payload)
       values ($1, $2, $3, $4)
       on conflict (sku) do nothing
       returning id`,
      [randomUUID(), storedProduct.id, sku, variant],
    )
    if (insertedVariant) variantsInserted++
    const { rows: [storedVariant] } = await client.query<{ product_id: string }>(
      'select product_id from public.catalog_variants where sku = $1',
      [sku],
    )
    if (!storedVariant || storedVariant.product_id !== storedProduct.id) {
      throw new CatalogMaintenanceError('Existing SKU conflicts with the approved seed product: ' + sku)
    }
  }
  return { productsInserted, variantsInserted }
}

async function main() {
  const args = process.argv.slice(2)
  if (args.length) throw new CatalogMaintenanceError('Usage: npm run db:seed-products')

  const { pool, client, database } = await connectCatalogMaintenance()
  try {
    await requireCatalogTables(client, tableNames)
    await client.query('begin')
    try {
      await client.query('select pg_advisory_xact_lock(20261203, 1)')
      if (!await confirmCatalogAction('SEED PRODUCT CATALOG')) {
        await client.query('rollback')
        console.log('Confirmation did not match; no rows were changed.')
        return
      }
      await seedTaxonomy(client)
      const inserted = await seedProducts(client)
      await client.query('commit')
      console.log(JSON.stringify({
        database,
        action: 'seeded inactive illustrative catalog',
        productsInserted: inserted.productsInserted,
        variantsInserted: inserted.variantsInserted,
        templates: productTemplates.length,
      }))
    } catch (error) {
      await client.query('rollback')
      throw error
    }
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error: unknown) => {
  const code = error instanceof Error && 'code' in error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
    ? ' (' + error.code + ')' : ''
  console.error(error instanceof CatalogMaintenanceError ? error.message : 'Catalog seed failed' + code)
  process.exitCode = 1
})
