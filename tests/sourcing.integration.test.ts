import { randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import app from '../server/app'
import { SITE } from '../config/site'
import { plannedVariants } from '../config/assortment'
import { database } from '../server/db'
import { adminUsers, catalogProducts, catalogVariants, catalogVerifications } from '../server/db/schema'
import type { Product } from '../lib/catalog/types'

const url = process.env.QAWAM_SOURCING_TEST_DATABASE_URL
if (url) {
  const target = new URL(url)
  if (target.protocol !== 'postgresql:' || target.hostname !== '127.0.0.1' || !target.pathname.startsWith('/qawam_sourcing_')) {
    throw new Error('Sourcing integration tests require a disposable loopback qawam_sourcing_ database')
  }
  process.env.DATABASE_URL = url
  process.env.ADMIN_JWT_SECRET = randomBytes(32).toString('hex')
}

const run = randomBytes(5).toString('hex')
let owner = '', staff = ''
const numericCode = BigInt('0x' + run).toString()
const sku = '000' + numericCode
const data = { supplier: 'مورد تجريبي', brand: 'Fixture brand', sku, barcode: '001' + numericCode, packAmount: 900,
  packUnit: 'g', price: 560, stock: 0, images: 'fixture image', labelEvidence: 'مرجع الملصق',
  notes: 'First line, "confirmed"\nالسطر الثاني' }
const key = 'whey-isolate-1'
const endpoint = '/admin/sourcing/whey-isolate/' + key

function api(path: string, method = 'GET', body?: unknown, cookie = owner) {
  return app.request('/api' + path, { method, headers: { Cookie: cookie, 'Content-Type': 'application/json', 'x-requested-with': SITE.csrfValue },
    body: body === undefined ? undefined : JSON.stringify(body) })
}

async function adminProduct(slug: string): Promise<{ product: Product; version: number }> {
  return (await api('/admin/products/' + slug)).json()
}

describe.skipIf(!url)('sourcing API with PostgreSQL', () => {
  beforeAll(async () => {
    const password = randomBytes(15).toString('hex')
    for (const role of ['owner', 'staff'] as const) {
      const email = role + '-' + run + '@example.test'
      await database().insert(adminUsers).values({ email, role, name: 'Fixture', passwordHash: await hash(password, 4) })
      const logged = await api('/admin/login', 'POST', { email, password }, '')
      expect(logged.status).toBe(200)
      if (role === 'owner') owner = logged.headers.get('set-cookie')?.split(';')[0] ?? ''
      else staff = logged.headers.get('set-cookie')?.split(';')[0] ?? ''
    }
    for (const [slug, category] of [['whey-isolate', 'protein-powders'], ['fish-oil', 'omega-3']]) {
      const payload = { type: slug, title: { en: 'Fixture ' + slug, ar: 'اختبار' }, description: { en: '', ar: '' },
        attributes: {}, facts: [], images: [], goals: [], active: false, featured: false, imported: false, sortOrder: 0,
        createdAt: new Date().toISOString(), plannedVariants: plannedVariants({ slug, category, type: slug }) }
      await database().insert(catalogProducts).values({ id: randomUUID(), slug, category, payload })
        .onConflictDoUpdate({ target: catalogProducts.slug, set: { payload, version: 1 } })
    }
  }, 10000)

  it('enforces auth, reviews sourcing separately, rejects duplicates, and guards stale edits', async () => {
    expect((await api('/admin/sourcing', 'GET', undefined, '')).status).toBe(401)
    expect((await api('/admin/sourcing/export', 'GET', undefined, '')).status).toBe(401)
    const initial = await adminProduct('whey-isolate')
    const missing = await api(endpoint, 'PUT', { data: { supplier: data.supplier }, version: initial.version }, staff)
    expect(await missing.json()).toMatchObject({ status: 'Partially Sourced', version: 2 })
    expect((await api(endpoint + '/verify', 'POST', { version: 2 })).status).toBe(422)
    expect((await api(endpoint, 'PUT', { data, version: 1 })).status).toBe(409)
    expect(await (await api(endpoint, 'PUT', { data, version: 2 }, staff)).json()).toMatchObject({ status: 'Ready for Review', version: 3 })
    expect((await api(endpoint + '/verify', 'POST', { version: 3 }, staff)).status).toBe(403)
    expect(await (await api(endpoint + '/verify', 'POST', { version: 3 })).json()).toMatchObject({ status: 'Verified', version: 4 })
    expect((await api('/admin/sourcing/fish-oil/fish-oil-1', 'PUT', { data, version: 1 })).status).toBe(422)
    const edited = await adminProduct('whey-isolate')
    expect((await api('/admin/products', 'PUT', { ...edited, product: { ...edited.product, sortOrder: 10 } })).status).toBe(200)
    expect((await adminProduct('whey-isolate')).product.plannedVariants?.[0].sourcing?.verifiedBy).toBeTruthy()
    expect(await database().select().from(catalogVariants)).toHaveLength(0)
    expect(await database().select().from(catalogVerifications)).toHaveLength(0)
  })

  it('previews without writes, applies reviewed input atomically, and resets verification on change', async () => {
    const current = await adminProduct('whey-isolate')
    const response = await api('/admin/sourcing/export')
    expect(response.headers.get('content-type')).toContain('text/csv')
    const exported = await response.text()
    expect(exported).toContain('"product_title","product_title_ar"')
    expect(exported).toContain('"Fixture whey-isolate","اختبار"')
    const csv = exported.replace('"560"', '"561"')
    for (const [modified, language] of [
      [csv.replace('"Fixture whey-isolate"', '"Renamed fixture"'), 'English'],
      [csv.replace('"اختبار"', '"عنوان آخر"'), 'Arabic'],
    ]) {
      const rejected = await (await api('/admin/sourcing/import', 'POST', { csv: modified })).json() as {
        preview: string; canApply: boolean; rows: Array<{ title: { en: string; ar: string }; errors: string[] }>
      }
      expect(rejected.canApply).toBe(false)
      expect(rejected.rows.some(row => row.errors.some(message => message.startsWith(language + ' product title')))).toBe(true)
      expect((await api('/admin/sourcing/import', 'POST', { csv: modified, preview: rejected.preview })).status).toBe(422)
      expect(await adminProduct('whey-isolate')).toEqual(current)
    }
    const p = await api('/admin/sourcing/import', 'POST', { csv })
    const result = await p.json() as { preview: string }
    expect(result).toMatchObject({ canApply: true, applied: false, changedProducts: 1,
      rows: expect.arrayContaining([expect.objectContaining({ title: current.product.title, changed: true })]) })
    expect((await adminProduct('whey-isolate')).version).toBe(current.version)
    const applied = await api('/admin/sourcing/import', 'POST', { csv, preview: result.preview })
    expect(await applied.json()).toMatchObject({ applied: true, changedProducts: 1 })
    const updated = await adminProduct('whey-isolate')
    expect(updated.product.title).toEqual(current.product.title)
    expect(updated.product.plannedVariants?.[0].sourcing).toMatchObject({ data: { ...data, price: 561 } })
    expect((await adminProduct('whey-isolate')).product.plannedVariants?.[0].sourcing?.verifiedAt).toBeUndefined()
    expect((await api('/admin/sourcing/import', 'POST', { csv, preview: result.preview })).status).toBe(409)
    const [{ id }] = await database().select({ id: catalogProducts.id }).from(catalogProducts).where(eq(catalogProducts.slug, 'whey-isolate'))
    const edit = await adminProduct('whey-isolate')
    const variant = { id: randomUUID(), launchSlot: key, sku, pack: { amount: 900, unit: 'g' }, flavor: 'chocolate',
      price: 561, stock: 0, images: [], sortOrder: 0, active: false }
    const refused = await api('/admin/products', 'PUT', { ...edit, product: { ...edit.product, variants: [variant] } })
    expect(await refused.json()).toMatchObject({ error: { code: 'SKU_SOURCING_VERIFICATION_REQUIRED' } })
    expect(await database().select().from(catalogVariants).where(eq(catalogVariants.productId, id))).toHaveLength(0)
    expect(await (await api('/products')).json()).toEqual({ items: [], total: 0 })
  })

  it('requires separate wellness evidence and keeps sourcing verification private', async () => {
    const path = '/admin/sourcing/fish-oil/fish-oil-1'
    const { version } = await adminProduct('fish-oil')
    const wellness = { ...data, sku: sku + '-W', barcode: '', regulatoryEvidence: 'fixture registration and label references' }
    const response = await api(path, 'PUT', { version, data: { ...wellness, barcode: undefined } })
    expect(await response.json()).toMatchObject({ status: 'Ready for Review', version: version + 1 })
    expect(await (await api(path + '/verify', 'POST', { version: version + 1 })).json()).toMatchObject({ status: 'Verified' })
    expect(await database().select().from(catalogVerifications)).toHaveLength(0)
    expect(await database().select().from(catalogVariants)).toHaveLength(0)
    expect((await api('/products/fish-oil')).status).toBe(404)
  })
})
