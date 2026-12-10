import { randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { describe, expect, it, vi } from 'vitest'
import { SITE } from '../config/site'
import app from '../server/app'
import { database } from '../server/db'
import { adminUsers, catalogProducts, catalogVariants } from '../server/db/schema'
import type { Product, PublicProduct, Variant } from '../lib/catalog/types'

vi.mock('next/server', () => ({ after: vi.fn() }))

const url = process.env.QAWAM_SOURCING_TEST_DATABASE_URL
if (url) {
  const target = new URL(url)
  if (target.protocol !== 'postgresql:' || target.hostname !== '127.0.0.1' || !target.pathname.startsWith('/qawam_sourcing_')) {
    throw new Error('Vitamin C integration tests require a disposable loopback sourcing database')
  }
  process.env.DATABASE_URL = url
  process.env.ADMIN_JWT_SECRET = randomBytes(32).toString('hex')
}

const slug = 'fixture-vitamin-c-s2'
const api = (path: string, method = 'GET', data?: unknown, cookie = '', csrf = true) => app.request('/api' + path, {
  method,
  headers: { Cookie: cookie, 'Content-Type': 'application/json', ...(csrf ? { 'x-requested-with': SITE.csrfValue } : {}) },
  body: data === undefined ? undefined : JSON.stringify(data),
})

describe.skipIf(!url)('Vitamin C publishing with PostgreSQL', () => {
  it('reviews a specific SKU, redacts evidence on public endpoints, and invalidates changed or withdrawn claims', async () => {
    const run = randomUUID()
    const password = randomBytes(20).toString('hex')
    const sessions = { owner: '', staff: '' }
    for (const role of ['owner', 'staff'] as const) {
      const email = role + '-s2-' + run + '@example.test'
      await database().insert(adminUsers).values({ email, role, name: 'Test reviewer', passwordHash: await hash(password, 4) })
      const login = await api('/admin/login', 'POST', { email, password })
      expect(login.status).toBe(200)
      sessions[role] = login.headers.get('set-cookie')?.split(';')[0] ?? ''
    }
    const makeVariant = (sku: string, amount: number, stock: number, form: { en: string; ar: string }, concentration: number): Variant => ({
      id: randomUUID(), sku, pack: { amount, unit: 'mL' }, price: 450, stock, sortOrder: amount, images: [], active: true,
      vitaminCEvidence: { form, concentration, stabilityReference: 'PRIVATE-STABILITY-' + sku, claimsReference: 'PRIVATE-CLAIMS-' + sku },
    })
    const first = makeVariant('S2-30', 30, 4, { en: 'Ascorbic acid', ar: 'حمض الأسكوربيك' }, 12.5)
    const second = makeVariant('S2-50', 50, 0, { en: 'Sodium ascorbyl phosphate', ar: 'فوسفات أسكوربيل الصوديوم' }, 8)
    const pending = makeVariant('S2-80', 80, 8, { en: 'Unverified form', ar: 'صيغة غير معتمدة' }, 18)
    const incomplete = { ...makeVariant('S2-90', 90, 8, { en: 'Missing evidence', ar: '' }, 10), active: false }
    const productId = randomUUID()
    await database().insert(catalogProducts).values({
      id: productId, slug, category: 'face-serums',
      payload: { type: 'vitamin-c', title: { en: 'Vitamin C fixture', ar: 'سيروم فيتامين سي للاختبار' },
        description: { en: 'Test only', ar: 'للاختبار فقط' }, attributes: {}, images: [], goals: [], facts: [],
        active: true, featured: false, imported: false, sortOrder: 0, createdAt: new Date().toISOString() },
    })
    for (const { id, sku, ...payload } of [first, second, pending, incomplete]) {
      await database().insert(catalogVariants).values({ id, sku, productId, payload })
    }
    const review = (variant: Variant, version: number, approved = true, cookie = sessions.owner, csrf = true) =>
      api('/admin/products/' + slug + '/variants/' + variant.id + '/vitamin-c-review', 'POST', { version, approved }, cookie, csrf)
    const publicDetail = async () => {
      const response = await api('/products/' + slug)
      expect(response.status).toBe(200)
      const body = await response.text()
      expect(body).not.toMatch(/PRIVATE-|vitaminCEvidence|vitaminCReview|fingerprint|approvedBy|plannedVariants/)
      return JSON.parse(body) as PublicProduct
    }
    const amounts = async () => Object.fromEntries((await publicDetail()).variants.map(v => [v.sku, v.verifiedVitaminC?.concentration]))
    const firstFact = async () => (await publicDetail()).variants.find(v => v.sku === first.sku)?.verifiedVitaminC
    expect((await publicDetail()).variants.every(v => !v.verifiedVitaminC)).toBe(true)
    expect((await review(first, 1, true, '')).status).toBe(401)
    expect((await review(first, 1, true, sessions.staff)).status).toBe(403)
    expect((await review(first, 1, true, sessions.owner, false)).status).toBe(403)
    expect((await review(incomplete, 1)).status).toBe(422)
    expect((await review(first, 1)).status).toBe(200)
    expect((await review(second, 1)).status).toBe(409)
    expect((await review(second, 2)).status).toBe(200)
    expect(await amounts()).toEqual({ 'S2-30': 12.5, 'S2-50': 8, 'S2-80': undefined })
    const listing = await api('/products?q=Vitamin+C+fixture')
    expect(listing.status).toBe(200)
    expect(await listing.text()).not.toMatch(/PRIVATE-|vitaminCSource|vitaminCReview|fingerprint|approvedBy/)
    const [baseRow] = await database().select().from(catalogProducts).where(eq(catalogProducts.id, productId))
    const comparison = { id: randomUUID(), slug: 's2-comparison-fixture', category: 'face-serums', payload: baseRow.payload }
    await database().insert(catalogProducts).values(comparison)
    const { id: _pendingId, sku: _pendingSku, ...pendingPayload } = pending
    void _pendingId
    void _pendingSku
    await database().insert(catalogVariants).values({ id: randomUUID(), sku: 'S2-COMPARE', productId: comparison.id, payload: pendingPayload })
    const compared = await api('/products/compare?' + new URLSearchParams({ a: slug, b: comparison.slug, aSku: first.sku }))
    expect(compared.status).toBe(200)
    const comparisonBody = await compared.text()
    expect(comparisonBody).not.toMatch(/PRIVATE-|vitaminCSource|vitaminCReview|fingerprint|approvedBy/)
    expect(JSON.parse(comparisonBody)).toMatchObject({ left: { verifiedVitaminC: { concentration: 12.5 } } })

    // Exercise a conflicting legacy record without passing it through the normal write validator.
    await database().update(catalogProducts).set({ payload: { ...baseRow.payload, attributes: { concentration: 90 } } })
      .where(eq(catalogProducts.id, productId))
    expect((await publicDetail()).attributes).not.toHaveProperty('concentration')
    expect(await firstFact()).toBeUndefined()
    await database().update(catalogProducts).set({ payload: baseRow.payload }).where(eq(catalogProducts.id, productId))
    const editor = async () => (await api('/admin/products/' + slug, 'GET', undefined, sessions.owner)).json() as Promise<{ product: Product; version: number }>
    const save = async (change: (variant: Variant) => Variant) => {
      const entry = await editor()
      entry.product.variants = entry.product.variants.map(variant => {
        if (variant.id === first.id) return change(variant)
        return variant.id === pending.id ? { ...variant, active: false } : variant
      })
      expect((await api('/admin/products', 'PUT', entry, sessions.staff)).status).toBe(200)
    }
    await save(v => ({ ...v, price: 475 }))
    expect((await firstFact())?.concentration).toBe(12.5)
    await save(v => ({ ...v, active: false, vitaminCEvidence: { ...v.vitaminCEvidence!, claimsReference: 'PRIVATE-UPDATED' } }))
    expect(await firstFact()).toBeUndefined()
    expect((await review(first, 5)).status).toBe(200)
    expect((await review(first, 6, false)).status).toBe(200)
    expect(await firstFact()).toBeUndefined()
    expect((await review(first, 7)).status).toBe(200)
    await save(v => ({ ...v, active: true }))
    expect(await amounts()).toEqual({ 'S2-30': 12.5, 'S2-50': 8 })
  }, 20000)
})
