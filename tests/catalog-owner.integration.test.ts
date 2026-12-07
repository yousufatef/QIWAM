import { randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import { beforeAll, describe, expect, it } from 'vitest'
import app from '../server/app'
import { SITE } from '../config/site'
import { database } from '../server/db'
import { adminUsers } from '../server/db/schema'
import type { Product } from '../lib/catalog/types'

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
let owner = ''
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
    id: randomUUID(), slug, category, type, title: { en: 'Owner managed ' + slug, ar: 'منتج المالك' },
    description: { en: 'Owner-entered description', ar: 'وصف المالك' }, images: [], goals: [], attributes: {}, facts: [],
    featured: false, imported: false, sortOrder: 0, active, createdAt: new Date().toISOString(), variants: [],
  }
}

describe.skipIf(!url)('owner-managed catalog API with PostgreSQL', () => {
  beforeAll(async () => {
    const password = randomBytes(16).toString('hex')
    await database().insert(adminUsers).values({ email: 'owner-' + run + '@example.test', role: 'owner', name: 'Test owner', passwordHash: await hash(password, 4) })
    const login = await app.request('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner-' + run + '@example.test', password }) })
    expect(login.status).toBe(200)
    owner = login.headers.get('set-cookie')?.split(';')[0] ?? ''
  }, 10000)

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
    const csv = (await exported.text()).replace('"price":250', '"price":275')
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
})
