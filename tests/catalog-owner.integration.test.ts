import { randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import app from '../server/app'
import { SITE } from '../config/site'
import { database } from '../server/db'
import { exportCatalogCsv, parseCatalogCsv } from '../server/modules/catalog/catalog-csv'
import { adminUsers, catalogBrands, catalogCategoryAttributes, catalogCategoryDefinitions, catalogMediaAssets, catalogProducts, catalogVariants } from '../server/db/schema'
import type { Image, Product } from '../lib/catalog/types'
import { mediaIsReferenced } from '../server/modules/media/references'

vi.mock('next/server', () => ({ after: vi.fn() }))
vi.mock('../server/modules/media/provider', async importOriginal => ({
  ...await importOriginal<typeof import('../server/modules/media/provider')>(),
  mediaAssetsEnabled: () => true,
  prepareProductImage: () => ({
    publicId: 'qawam/products/75a42848-cb28-43dc-bf4f-2a7cf2288834',
    url: 'https://example.test/qawam/products/75a42848-cb28-43dc-bf4f-2a7cf2288834',
  }),
  uploadProductImage: async (bytes: Uint8Array) => bytes.length,
}))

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
    const priorAssignments = await database().select().from(catalogCategoryAttributes).where(eq(catalogCategoryAttributes.category, category))
    const [priorTaxonomy] = await database().select().from(catalogCategoryDefinitions).where(eq(catalogCategoryDefinitions.code, 'omega-3'))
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
      await database().delete(catalogCategoryAttributes).where(eq(catalogCategoryAttributes.category, category))
      if (priorAssignments.length) await database().insert(catalogCategoryAttributes).values(priorAssignments)
      await database().update(catalogCategoryDefinitions).set({ active: priorTaxonomy.active }).where(eq(catalogCategoryDefinitions.code, 'omega-3'))
    }
  })

  it('publishes an unbranded product in owner-created taxonomy and preserves SKU options through later edits', async () => {
    const department = 'home-' + run
    const category = 'containers-' + run
    const attribute = 'volume-' + run
    const label = { en: 'Containers', ar: 'عبوات' }
    const departmentInput = { code: department, label, sortOrder: 9, active: true }
    expect((await api('/admin/departments', 'POST', departmentInput, staff)).status).toBe(403)
    expect((await api('/admin/departments', 'POST', departmentInput)).status).toBe(201)
    const categoryInput = { code: category, department, label, sortOrder: 4, active: true }
    expect((await api('/admin/categories', 'POST', categoryInput)).status).toBe(201)
    expect((await api('/admin/categories/' + category + '/types', 'POST', { code: 'glass', label })).status).toBe(201)
    const attributeInput = { code: attribute, kind: 'single', label: { en: 'Capacity', ar: 'السعة' },
      choices: { small: { en: 'Small', ar: 'صغير' }, large: { en: 'Large', ar: 'كبير' } } }
    expect((await api('/admin/attributes', 'POST', attributeInput)).status).toBe(201)
    const optionPath = '/admin/attributes/' + attribute + '/values'
    const labels = { en: 'Additional capacity', ar: 'سعة إضافية' }
    const additions = await Promise.all(['extra-one', 'extra-two'].map(code => api(optionPath, 'POST', { code, label: labels })))
    expect(additions.map(result => result.status)).toEqual([201, 201])
    expect((await api(optionPath + '/extra-one', 'PATCH', { label: { ...labels, en: 'Updated capacity' } })).status).toBe(200)
    expect(await (await api('/admin/attributes/' + attribute)).json()).toMatchObject({
      choices: { 'extra-one': { en: 'Updated capacity' }, 'extra-two': labels },
    })
    expect((await api(optionPath + '/extra-one', 'DELETE', undefined, staff)).status).toBe(403)
    expect((await api(optionPath + '/extra-one', 'DELETE')).status).toBe(200)
    expect((await api('/admin/attributes/' + attribute, 'PATCH', { ...attributeInput, preserveValues: true })).status).toBe(200)
    expect(await (await api('/admin/attributes/' + attribute)).json()).toMatchObject({ choices: { 'extra-two': labels } })
    const assignmentUrl = '/admin/categories/' + category + '/attributes'
    const assignmentsPath = '/admin/categories/' + category + '/assignments'
    expect((await api(assignmentsPath, 'POST', { attribute, required: true, scope: 'variant', sortOrder: 0 })).status).toBe(201)
    expect((await api(assignmentsPath + '/variant/' + attribute, 'PATCH', { required: true, sortOrder: 2 })).status).toBe(200)
    const draft = { ...product('owner-container-' + run, category, 'glass', false), brand: undefined }
    const created = await api('/admin/products', 'PUT', { product: draft, version: 0 }, staff)
    expect(created.status).toBe(200)
    const upload = new FormData()
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lh0AAAAASUVORK5CYII=', 'base64')
    upload.set('file', new File([png], 'fixture.png', { type: 'image/png' }))
    const media = await app.request('/api/admin/media/upload', { method: 'POST', headers: { Cookie: owner, 'x-requested-with': SITE.csrfValue }, body: upload })
    expect(media.status).toBe(201)
    const { image } = await media.json() as { image: Image }
    image.alt = { en: 'Glass container', ar: 'عبوة زجاجية' }
    const variant = sku({ sku: 'OWNER-SMALL-' + run, pack: undefined, stock: null, options: { [attribute]: 'small' }, images: [image] })
    const variantsUrl = '/admin/products/' + draft.slug + '/variants'
    expect((await api(variantsUrl, 'POST', { version: 1, variant: { ...variant, options: {} } })).status).toBe(422)
    const added = await api(variantsUrl, 'POST', { version: 1, variant }, staff)
    expect(added.status).toBe(201)
    const entry = await added.json() as { product: Product; version: number }
    expect((await api('/admin/products', 'PUT', { ...entry, product: { ...entry.product, active: true } }, staff)).status).toBe(403)
    expect((await api('/admin/products', 'PUT', { ...entry, product: { ...entry.product, active: true } })).status).toBe(200)

    const editedSlug = category + '-new'
    const categoryMoved = await api('/admin/categories/' + category, 'PATCH', { ...categoryInput, slug: editedSlug, image, defaultType: 'glass' })
    expect(categoryMoved.status).toBe(200)
    expect(await categoryMoved.json()).toMatchObject({ defaultType: 'glass' })
    const listing = await api('/products?category=' + category + '&q=' + encodeURIComponent('صغير'), 'GET', undefined, '')
    expect(await listing.json()).toMatchObject({ total: 1, items: [{ product: { slug: draft.slug, categorySlug: editedSlug },
      variant: { id: variant.id, stock: null, optionLabels: [{ en: 'Small', ar: 'صغير' }] } }] })
    const remaining = { large: attributeInput.choices.large }
    expect((await api('/admin/attributes/' + attribute, 'PATCH', { ...attributeInput, choices: remaining })).status).toBe(409)
    expect((await api(optionPath + '/small', 'DELETE')).status).toBe(409)
    expect((await api(assignmentsPath + '/variant/' + attribute, 'DELETE')).status).toBe(409)
    expect((await api(assignmentUrl, 'PUT', { assignments: [] })).status).toBe(409)
    expect((await api('/admin/departments/' + department, 'DELETE')).status).toBe(409)
    expect((await api('/admin/categories/' + category, 'DELETE')).status).toBe(409)
    expect((await api('/admin/categories/' + category, 'PATCH', { ...categoryInput, department: 'health-wellness' })).status).toBe(409)
    expect((await api(variantsUrl + '/' + variant.id, 'PATCH', { version: 2, variant: { stock: 4 } })).status).toBe(409)
    expect((await api(variantsUrl + '/' + variant.id, 'PATCH', { version: 3, variant: { stock: 4 } }, staff)).status).toBe(200)
    expect((await api(variantsUrl + '/' + variant.id, 'DELETE', { version: 4 })).status).toBe(422)
    const read = await (await api('/admin/products/' + draft.slug)).json() as { product: Product; version: number }
    const archived = await api('/admin/products', 'PUT', { ...read, product: { ...read.product, status: 'archived' } })
    expect(archived.status).toBe(200)
    expect((await api('/products/' + draft.slug, 'GET', undefined, '')).status).toBe(404)
    expect((await api(variantsUrl + '/' + variant.id, 'DELETE', { version: 5 })).status).toBe(200)
    expect(await database().transaction(tx => mediaIsReferenced(tx, image.publicId!, image.url))).toBe(true)
    expect((await database().select().from(catalogMediaAssets).where(eq(catalogMediaAssets.publicId, image.publicId!)))[0].state).toBe('attached')
  })
})
