import { randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import app from '../server/app'
import { SITE } from '../config/site'
import { database } from '../server/db'
import { exportCatalogCsv, parseCatalogCsv } from '../server/modules/catalog/catalog-csv'
import { adminUsers, catalogBrands, catalogCategories, catalogProducts, catalogTaxonomy, catalogVariants } from '../server/db/schema'
import type { Product } from '../lib/catalog/types'

vi.mock('next/server', () => ({ after: vi.fn() }))

const url = process.env.QAWAM_CATALOG_TEST_DATABASE_URL
if (url) {
  const target = new URL(url)
  if (target.protocol !== 'postgresql:' || target.hostname !== '127.0.0.1' || !target.pathname.startsWith('/qawam_catalog_')) {
    throw new Error('Catalog integration tests require a disposable loopback qawam_catalog_ database')
  }
  process.env.DATABASE_URL = url
  process.env.ADMIN_JWT_SECRET = randomBytes(32).toString('hex')
}

const run = randomBytes(5).toString('hex')
const fixtureBrand = 'owner-fixture-' + run
let owner = ''
let staff = ''
const sku = (patch: Partial<Product['variants'][number]> = {}) => ({
  id: randomUUID(), sku: 'OWNER-' + run.toUpperCase(), pack: { amount: 250, unit: 'mL' as const },
  price: 250, compareAt: 300, stock: 6, images: [], sortOrder: 0, active: true, ...patch,
})

function api(path: string, method = 'GET', body?: unknown, cookie = owner) {
  return app.request('/api' + path, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', 'x-requested-with': SITE.csrfValue },
    body: body === undefined ? undefined : JSON.stringify(body) })
}

function product(slug: string, category = 'shampoo', type = 'everyday-shampoo', active = true): Product {
  return {
    id: randomUUID(), slug, category, type, brand: fixtureBrand, title: { en: 'Owner managed ' + slug, ar: 'منتج المالك' },
    description: { en: 'Owner-entered description', ar: 'وصف المالك' },
    images: [{ url: 'https://example.test/fixture.png', alt: { en: 'Fixture product', ar: 'منتج تجريبي' } }],
    goals: [], attributes: {}, facts: [],
    featured: false, imported: false, sortOrder: 0, active, createdAt: new Date().toISOString(), variants: [],
  }
}

describe.skipIf(!url)('owner-managed catalog API with PostgreSQL', () => {
  beforeAll(async () => {
    await database().insert(catalogBrands).values({ slug: fixtureBrand, name: { en: 'Fixture brand', ar: 'علامة تجريبية' } })
    const password = randomBytes(16).toString('hex')
    const passwordHash = await hash(password, 4)
    for (const role of ['owner', 'staff'] as const) {
      const email = role + '-' + run + '@example.test'
      await database().insert(adminUsers).values({ email, role, name: 'Test ' + role, passwordHash })
      const login = await app.request('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }) })
      expect(login.status).toBe(200)
      const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? ''
      if (role === 'owner') owner = cookie
      else staff = cookie
    }
  }, 10000)

  it('identifies a reserved demo brand and lets the same draft save with a catalog brand', async () => {
    const draft = product('owner-brand-correction-' + run, 'shampoo', 'everyday-shampoo', false)
    const rejected = await api('/admin/products', 'PUT', { product: { ...draft, brand: 'qawam-demo-hair-care' }, version: 0 })
    expect(rejected.status).toBe(422)
    await expect(rejected.json()).resolves.toMatchObject({
      error: { code: 'DEMO_MEDIA_RESERVED', details: ['product.brand: Choose a catalog brand or leave the brand empty.'] },
    })

    const corrected = await api('/admin/products', 'PUT', { product: draft, version: 0 })
    expect(corrected.status).toBe(200)
    await expect(corrected.json()).resolves.toMatchObject({ product: { id: draft.id, brand: fixtureBrand }, version: 1 })
  })

  it('creates and publishes a product with direct owner-entered variant pricing and inventory', async () => {
    const draft = product('owner-shampoo-' + run)
    const variant = sku({ active: true })
    const created = await api('/admin/products', 'PUT', { product: { ...draft, active: false, variants: [variant] }, version: 0 })
    expect(created.status).toBe(200)
    const saved = await created.json() as { product: Product; version: number }
    expect(saved.product.variants[0]).toMatchObject({ sku: variant.sku, price: 250, compareAt: 300, stock: 6 })
    expect(saved.product).not.toHaveProperty('plannedVariants')
    const published = await api('/admin/products', 'PUT', { product: { ...saved.product, active: true }, version: saved.version })
    expect(published.status).toBe(200)
    expect(await (await api('/products/' + draft.slug, 'GET', undefined, '')).json()).toMatchObject({
      slug: draft.slug, active: true, variants: [expect.objectContaining({ sku: variant.sku, price: 250, compareAt: 300 })],
    })

    const exported = await api('/admin/catalog/export')
    expect(exported.status).toBe(200)
    const [edit] = parseCatalogCsv(await exported.text()).filter(item => item.product.slug === draft.slug)
    edit.product.variants[0].price = 275
    const csv = exportCatalogCsv([edit])
    const preview = await api('/admin/catalog/import', 'POST', { csv, dryRun: true })
    expect(preview.status).toBe(200)
    expect(await preview.json()).toMatchObject({ dryRun: true, items: [expect.objectContaining({ slug: draft.slug })] })
    await expect((await api('/admin/products/' + draft.slug)).json()).resolves.toMatchObject({ product: { variants: [expect.objectContaining({ price: 250 })] } })
    const applied = await api('/admin/catalog/import', 'POST', { csv, dryRun: false })
    expect(applied.status).toBe(200)
    expect(await (await api('/admin/products/' + draft.slug)).json()).toMatchObject({ product: { variants: [expect.objectContaining({ price: 275 })] } })
  })

  it('keeps exact-SKU Health & Wellness approval as the independent publication gate', async () => {
    const draft = product('owner-fish-oil-' + run, 'omega-3', 'fish-oil', false)
    draft.facts = [{ code: 'epa', amount: 180, unit: 'mg' }, { code: 'dha', amount: 120, unit: 'mg' }]
    draft.warnings = { en: 'Read the label.', ar: 'اقرأ الملصق.' }
    const variant = sku({ sku: 'OWNER-WELLNESS-' + run.toUpperCase(), pack: { amount: 30, unit: 'count' }, packCount: 30,
      servingSize: { en: 'One capsule', ar: 'كبسولة واحدة' }, servings: 30, active: false })
    const created = await api('/admin/products', 'PUT', { product: { ...draft, variants: [variant] }, version: 0 })
    expect(created.status).toBe(200)
    const saved = await created.json() as { product: Product; version: number }
    const evidence = await api('/admin/variants/' + variant.id + '/verification', 'PUT', {
      classification: 'Test category', authorization: 'Test-only registry reference', labelReference: 'Test label reference',
      warnings: 'Test warnings', allowedClaims: 'Test claims', channelEvidence: 'Test sales channel',
    })
    expect(evidence.status).toBe(200)
    const record = await evidence.json() as { fingerprint: string; reviewVersion: string }
    const reviewed = await api('/admin/variants/' + variant.id + '/review', 'POST', {
      outcome: 'approved', fingerprint: record.fingerprint, reviewVersion: record.reviewVersion,
    })
    expect(reviewed.status).toBe(200)
    const published = await api('/admin/products', 'PUT', { product: { ...saved.product, active: true,
      variants: saved.product.variants.map(item => ({ ...item, active: true })) }, version: saved.version })
    expect(published.status).toBe(200)
    expect(await (await api('/products/' + draft.slug, 'GET', undefined, '')).json()).toMatchObject({
      slug: draft.slug, variants: [expect.objectContaining({ sku: variant.sku })],
    })
  })

  it('allows owners to delete unreferenced products and brands, but blocks staff and in-use brands', async () => {
    const brandSlug = 'owner-delete-brand-' + run
    const createdBrand = await api('/admin/brands', 'PUT', {
      slug: brandSlug, name: { en: 'Delete test brand', ar: 'علامة اختبار الحذف' },
    })
    expect(createdBrand.status).toBe(200)

    const draft = product('owner-delete-product-' + run, 'shampoo', 'everyday-shampoo', false)
    const variant = sku({ sku: 'OWNER-DELETE-' + run.toUpperCase(), active: false })
    const createdProduct = await api('/admin/products', 'PUT', {
      product: { ...draft, brand: brandSlug, variants: [variant] }, version: 0,
    })
    expect(createdProduct.status).toBe(200)
    expect((await api('/admin/brands/' + brandSlug, 'DELETE', undefined, staff)).status).toBe(403)
    const blockedBrand = await api('/admin/brands/' + brandSlug, 'DELETE')
    expect(blockedBrand.status).toBe(409)
    expect(await blockedBrand.json()).toMatchObject({ error: { code: 'BRAND_IN_USE' } })
    expect((await api('/admin/products/' + draft.slug, 'DELETE', undefined, staff)).status).toBe(403)

    const removedProduct = await api('/admin/products/' + draft.slug, 'DELETE')
    expect(removedProduct.status).toBe(200)
    expect(await database().select().from(catalogProducts).where(eq(catalogProducts.id, draft.id))).toHaveLength(0)
    expect(await database().select().from(catalogVariants).where(eq(catalogVariants.id, variant.id))).toHaveLength(0)
    expect((await api('/admin/brands/' + brandSlug, 'DELETE')).status).toBe(200)
  })

  it('blocks clearing category attributes still in use and deactivates taxonomy without removing it', async () => {
    const category = 'facial-cleansers'
    const productId = randomUUID()
    const slug = 'owner-attribute-use-' + run
    const [priorAssignments] = await database().select().from(catalogCategories).where(eq(catalogCategories.code, category))
    const taxonomyKey = 'category:omega-3'
    const [priorTaxonomy] = await database().select().from(catalogTaxonomy).where(eq(catalogTaxonomy.key, taxonomyKey))
    await database().insert(catalogProducts).values({
      id: productId, slug, category,
      payload: {
        type: 'gentle-hydrating', title: { en: 'Attribute guard test', ar: 'اختبار حماية السمات' },
        description: { en: 'Test only', ar: 'للاختبار فقط' }, images: [], goals: [], attributes: { skinType: 'dry' },
        facts: [], featured: false, imported: false, sortOrder: 0, active: false, createdAt: new Date().toISOString(),
      },
    })

    try {
      const blocked = await api('/admin/categories/' + category + '/attributes', 'DELETE')
      expect(blocked.status).toBe(409)
      expect(await blocked.json()).toMatchObject({ error: { code: 'ATTRIBUTES_IN_USE' } })
      expect((await api('/admin/categories/' + category + '/attributes', 'DELETE', undefined, staff)).status).toBe(403)

      await database().delete(catalogProducts).where(eq(catalogProducts.id, productId))
      const cleared = await api('/admin/categories/' + category + '/attributes', 'DELETE')
      expect(cleared.status).toBe(200)
      expect(await cleared.json()).toEqual([])

      expect((await api('/admin/taxonomy/category/omega-3', 'DELETE', undefined, staff)).status).toBe(403)
      const deactivated = await api('/admin/taxonomy/category/omega-3', 'DELETE')
      expect(deactivated.status).toBe(200)
      expect(await deactivated.json()).toMatchObject({ code: 'omega-3', active: false })
    } finally {
      await database().delete(catalogProducts).where(eq(catalogProducts.id, productId))
      if (priorAssignments) {
        await database().update(catalogCategories).set({ optionalAttributes: priorAssignments.optionalAttributes })
          .where(eq(catalogCategories.code, category))
      } else {
        await database().delete(catalogCategories).where(eq(catalogCategories.code, category))
      }
      if (priorTaxonomy) {
        await database().update(catalogTaxonomy).set({ payload: priorTaxonomy.payload }).where(eq(catalogTaxonomy.key, taxonomyKey))
      } else {
        await database().delete(catalogTaxonomy).where(eq(catalogTaxonomy.key, taxonomyKey))
      }
    }
  })
})
