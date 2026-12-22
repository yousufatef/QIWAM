import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import site from '../server/app'
import { SITE } from '../config/site'
import { neonFixture } from '../config/demo'
import { database } from '../server/db'
import { trackingExpiry } from '../server/modules/commerce/service'
import { commerceTrackingLinks, commerceOrderEvents, commerceOrders, commercePromos, deliveryZones } from '../server/db/commerce-schema'
import { adminUsers, catalogProducts, catalogVariants } from '../server/db/schema'
import type { OrderReceipt, QuoteView } from '../lib/commerce'
import type { Product } from '../lib/catalog/types'

vi.mock('next/server', () => ({ after: vi.fn() }))

const url = process.env.QAWAM_COMMERCE_TEST_DATABASE_URL
if (url) {
  const target = new URL(url)
  if (target.protocol !== 'postgresql:' || target.hostname !== '127.0.0.1' || !target.pathname.startsWith('/qawam_commerce_')) {
    throw new Error('Commerce integration tests require a disposable loopback qawam_commerce_ database')
  }
  process.env.DATABASE_URL = url
  process.env.ADMIN_JWT_SECRET = randomBytes(32).toString('hex')
}

const input = { customerName: 'Fixture Buyer', phone: '01012345678', city: 'Cairo district', address: 'Fixture Street 42',
  email: 'guest@example.test', notes: 'Fixture private note' }
const run = randomBytes(5).toString('hex')
const code = 'TEST-' + run.toUpperCase()
const verificationId = () => randomUUID()
let ownerCookie = ''
let staffCookie = ''

async function api(path: string, data?: unknown, options: { key?: string; method?: string; cookie?: string; csrf?: boolean } = {}) {
  return site.request('/api' + path, {
    method: options.method ?? (data === undefined ? 'GET' : 'POST'),
    headers: { 'Content-Type': 'application/json',
      ...(options.key ? { 'Idempotency-Key': options.key } : {}),
      ...(options.cookie ? { Cookie: options.cookie } : {}),
      ...(options.csrf ? { 'x-requested-with': SITE.csrfValue } : {}),
    },
    body: data === undefined ? undefined : JSON.stringify(data),
  })
}

async function seed(stock: number | null, price = 1000, wellness = false) {
  const productId = randomUUID()
  const id = verificationId()
  const slug = 'commerce-' + id
  const name = wellness ? 'Unapproved omega' : 'Fixture whey'
  await database().insert(catalogProducts).values({
    id: productId, slug, category: wellness ? 'omega-3' : 'protein-powders',
    payload: { type: wellness ? 'fish-oil' : 'whey-isolate', title: { en: name, ar: 'منتج تجريبي' },
      description: { en: 'Test only', ar: 'للاختبار فقط' }, attributes: {}, facts: [], images: [], goals: [], featured: false,
      imported: false, sortOrder: 0, active: true, createdAt: new Date().toISOString() },
  })
  await database().insert(catalogVariants).values({ id, productId, sku: 'TEST-' + id,
    payload: { pack: { amount: 900, unit: 'g' }, stock, price, images: [], sortOrder: 0, active: true } })
  return { id, productId, slug }
}

function orderInput(id: string, qty = 1, promo?: string) {
  return { zone: 'cairo', lines: [{ id, qty }], ...(promo ? { promo } : {}) }
}
async function quoted(id: string, qty = 1, promo?: string) {
  const selection = orderInput(id, qty, promo)
  const result = await api('/quote', selection)
  expect(result.status).toBe(200)
  const quote = await result.json() as QuoteView
  return { quote, body: { ...selection, fingerprint: quote.fingerprint, customer: input, locale: 'en' } }
}
async function stock(id: string) {
  const [row] = await database().select().from(catalogVariants).where(eq(catalogVariants.id, id))
  return row.payload.stock
}
function change(number: string, from: string, to: string, details: object = {}) {
  return api('/admin/orders/' + number + '/status', { from, to, ...details }, { cookie: ownerCookie, csrf: true })
}

describe.skipIf(!url)('COD HTTP API with PostgreSQL', () => {
  beforeAll(async () => {
    await database().update(deliveryZones).set({ active: true, fee: 65, daysMin: 2, daysMax: 4 }).where(eq(deliveryZones.code, 'cairo'))
    await database().insert(commercePromos).values({ code, kind: 'percent', value: 10, active: true, usageLimit: 1 })
    const password = randomBytes(16).toString('hex')
    const passwordHash = await hash(password, 4)
    for (const role of ['owner', 'staff'] as const) {
      const email = role + '-' + run + '@example.test'
      await database().insert(adminUsers).values({ role, email, name: 'Test ' + role, passwordHash })
      const result = await api('/admin/login', { email, password })
      expect(result.status).toBe(200)
      const cookie = result.headers.get('set-cookie')?.split(';')[0] ?? ''
      expect(cookie).toBeTruthy()
      if (role === 'owner') ownerCookie = cookie
      else staffCookie = cookie
    }
  }, 10000)

  it('reports committed order arrivals to both admin roles without leaking guest details or duplicating retries', async () => {
    const path = '/admin/orders/notifications'
    const feed = async (cookie: string, readThrough = 0) => {
      const response = await api(path + '?readThrough=' + readThrough, undefined, { cookie })
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      return response.json()
    }
    expect((await api(path)).status).toBe(401)
    expect((await api(path + '?readThrough=-1', undefined, { cookie: staffCookie })).status).toBe(400)
    const before = await feed(ownerCookie)
    const { id } = await seed(1)
    const { body } = await quoted(id)
    const key = randomUUID()
    const [placed, replayed] = await Promise.all([api('/orders', body, { key }), api('/orders', body, { key })])
    expect(placed.ok && replayed.ok).toBe(true)
    const { number } = await placed.json() as OrderReceipt
    expect((await replayed.json()).number).toBe(number)
    const received = await feed(ownerCookie, before.cursor)
    expect(received).toEqual({ cursor: expect.any(Number), unreadCount: 1, pending: before.pending + 1, recent: [number] })
    expect(received.cursor).toBeGreaterThan(before.cursor)
    expect(await feed(staffCookie, before.cursor)).toEqual(received)
    expect(await feed(staffCookie, received.cursor)).toEqual({ ...received, unreadCount: 0, recent: [] })

    const statusPath = '/admin/orders/' + number + '/status'
    expect((await api(statusPath, { from: 'pending', to: 'confirmed' }, { cookie: staffCookie })).status).toBe(403)
    expect((await api(statusPath, { from: 'pending', to: 'confirmed' }, { cookie: staffCookie, csrf: true })).status).toBe(200)
    expect(await feed(ownerCookie, before.cursor)).toEqual({ ...received, pending: before.pending })
  })

  it('sells an ordinary owner-published option at the Admin-configured rate for its delivery zone', async () => {
    const id = randomUUID()
    const variant = { id, sku: 'DEMO-DESIGN-' + run, pack: { amount: 250, unit: 'mL' },
      price: 250, compareAt: 300, stock: 2, images: [], sortOrder: 0, active: true } satisfies Product['variants'][number]
    const product: Product = {
      id: randomUUID(), slug: 'owner-cod-' + run, category: 'shampoo', type: 'everyday-shampoo',
      title: { en: 'Owner-managed shampoo', ar: 'شامبو' }, description: { en: 'Owner-entered description', ar: 'وصف الشامبو' },
      images: [{ url: 'https://example.test/shampoo.png', alt: { en: 'Shampoo bottle', ar: 'زجاجة شامبو' } }],
      goals: [], attributes: {}, facts: [], featured: false, imported: false, sortOrder: 0,
      active: true, createdAt: new Date().toISOString(), variants: [variant],
    }
    const admin = { method: 'PUT', cookie: ownerCookie, csrf: true }
    const published = await api('/admin/products', { product, version: 0 }, admin)
    expect(published.status).toBe(200)
    await expect(published.json()).resolves.toMatchObject({ product: { active: true,
      variants: [{ id, sku: variant.sku, price: 250, compareAt: 300, stock: 2 }] } })
    expect((await api('/admin/delivery', { code: 'luxor', fee: 85, daysMin: 3, daysMax: 6, active: true }, admin)).status).toBe(200)
    const selection = { ...orderInput(id), zone: 'luxor' }
    const quoted = await api('/quote', selection)
    expect(quoted.status).toBe(200)
    const quote = await quoted.json() as QuoteView
    expect(quote).toMatchObject({ zone: { code: 'luxor', daysMin: 3, daysMax: 6 }, deliveryFee: 85, total: 335 })
    const placed = await api('/orders', { ...selection, locale: 'en', customer: input, fingerprint: quote.fingerprint }, { key: randomUUID() })
    expect(placed.status).toBe(200)
    await expect(placed.json()).resolves.toMatchObject({ number: expect.stringMatching(/^QW-/), total: 335 })
    expect(await stock(id)).toBe(1)
  })

  it('excludes a tagged fixture even when its SKU uses ordinary catalog text', async () => {
    const { id } = await seed(2)
    const [variant] = await database().select().from(catalogVariants).where(eq(catalogVariants.id, id))
    await database().update(catalogVariants).set({ payload: { ...variant.payload, demoFixture: neonFixture } })
      .where(eq(catalogVariants.id, id))
    const result = await api('/quote', orderInput(id))
    expect(result.status).toBe(409)
    await expect(result.json()).resolves.toMatchObject({ error: { code: 'OUT_OF_STOCK' } })
    expect(await stock(id)).toBe(2)
  })

  it('places a bilingual COD order, replays concurrent duplicate submissions, snapshots prices, protects tracking, and restores once', async () => {
    const { id, productId, slug } = await seed(2, 1500)
    const { quote, body } = await quoted(id, 1, code)
    expect(quote.total).toBe(1415)
    const key = randomUUID()
    const responses = await Promise.all([api('/orders', { ...body, locale: 'ar' }, { key }), api('/orders', { ...body, locale: 'ar' }, { key })])
    for (const response of responses) expect(response.status).toBe(200)
    const [first, second] = await Promise.all(responses.map(response => response.json() as Promise<OrderReceipt>))
    expect(second).toEqual(first)
    expect((await api('/orders', { changed: true }, { key })).status).toBe(200)
    expect((await api('/orders/receipt', {}, { key })).status).toBe(200)
    expect(await stock(id)).toBe(1)
    expect((await database().select().from(catalogProducts).where(eq(catalogProducts.id, productId)))[0].version).toBe(2)
    expect((await database().select().from(commerceOrders).where(eq(commerceOrders.idempotencyKey, key)))).toHaveLength(1)
    expect((await database().select().from(commercePromos).where(eq(commercePromos.code, code)))[0].usedCount).toBe(1)
    const blockedProduct = await api('/admin/products/' + slug, undefined, { method: 'DELETE', cookie: ownerCookie, csrf: true })
    expect(blockedProduct.status).toBe(409)
    expect(await blockedProduct.json()).toMatchObject({ error: { code: 'PRODUCT_IN_USE' } })
    const blockedPromotion = await api('/admin/promos/' + code, undefined, { method: 'DELETE', cookie: ownerCookie, csrf: true })
    expect(blockedPromotion.status).toBe(409)
    expect(await blockedPromotion.json()).toMatchObject({ error: { code: 'PROMOTION_IN_USE' } })
    const [variant] = await database().select().from(catalogVariants).where(eq(catalogVariants.id, id))
    await database().update(catalogVariants).set({ payload: { ...variant.payload, price: 1800 } }).where(eq(catalogVariants.id, id))
    expect((await api('/orders/track', { number: first.number, phone: '01212345678' })).status).toBe(404)
    expect((await api('/orders/tracking', { number: first.number, token: 'a'.repeat(43) })).status).toBe(404)
    const lookup = await api('/orders/track', { number: first.number, phone: input.phone })
    expect(lookup.status).toBe(200)
    const token = (await lookup.json() as { token: string }).token
    const tracked = await api('/orders/tracking', { number: first.number, token })
    const response = await tracked.text()
    expect(tracked.headers.get('cache-control')).toBe('no-store')
    expect(JSON.parse(response)).toMatchObject({ total: 1415, locale: 'ar', lines: [{ unitPrice: 1500 }], status: 'pending' })
    for (const value of [input.customerName, input.email, input.address, input.notes, '+201012345678']) expect(response).not.toContain(value)
    expect((await api('/admin/orders/' + first.number)).status).toBe(401)
    expect((await api('/admin/orders/' + first.number + '/status', { from: 'pending', to: 'confirmed' }, { cookie: ownerCookie })).status).toBe(403)
    expect((await api('/admin/delivery', undefined, { cookie: staffCookie })).status).toBe(403)
    expect((await api('/admin/delivery', undefined, { cookie: ownerCookie })).status).toBe(200)
    const staffSearch = await api('/admin/orders?q=' + first.number + '&status=&from=&to=', undefined, { cookie: staffCookie })
    expect(staffSearch.status).toBe(200)
    expect(await staffSearch.json()).toMatchObject({ total: 1, items: [{ number: first.number }] })
    expect((await change(first.number, 'pending', 'delivered')).status).toBe(422)
    expect((await change(first.number, 'pending', 'confirmed')).status).toBe(200)
    const cancelled = await Promise.all([change(first.number, 'confirmed', 'cancelled', { reason: 'Fixture cancel' }),
      change(first.number, 'confirmed', 'cancelled', { reason: 'Fixture duplicate' })])
    // A repeated transition to the current status is an idempotent success.
    expect(cancelled.map(item => item.status)).toEqual([200, 200])
    expect(await stock(id)).toBe(2)
    const adminDetail = await api('/admin/orders/' + first.number, undefined, { cookie: ownerCookie })
    expect(await adminDetail.json()).toMatchObject({ items: [{ deducted: 1, restored: 1, unitPrice: 1500 }], order: { status: 'cancelled' },
      events: [{ status: 'pending' }, { status: 'confirmed' }, { status: 'cancelled' }] })
    expect((await database().select().from(commercePromos).where(eq(commercePromos.code, code)))[0].usedCount).toBe(0)
    expect((await api('/admin/promos/' + code, undefined, { method: 'DELETE', cookie: ownerCookie, csrf: true })).status).toBe(409)
  }, 15000)

  it('rejects stale prices, invalid input, stock shortages, and unapproved wellness SKUs', async () => {
    const { id } = await seed(1)
    const { body } = await quoted(id)
    expect((await api('/orders', { ...body, customer: { ...input, phone: '123' } }, { key: randomUUID() })).status).toBe(400)
    const [variant] = await database().select().from(catalogVariants).where(eq(catalogVariants.id, id))
    await database().update(catalogVariants).set({ payload: { ...variant.payload, price: 2000 } }).where(eq(catalogVariants.id, id))
    const stale = await api('/orders', body, { key: randomUUID() })
    expect(stale.status).toBe(409)
    expect(await stale.json()).toMatchObject({ error: { code: 'QUOTE_CHANGED' } })
    expect(await stock(id)).toBe(1)
    expect((await api('/quote', orderInput(id, 2))).status).toBe(409)
    expect((await api('/quote', { ...orderInput(id), zone: 'giza' })).status).toBe(422)
    const omega = await seed(1, 500, true)
    expect((await api('/quote', orderInput(omega.id))).status).toBe(409)
  })

  it('combines order search, status and Cairo dates with stable sorting and page bounds', async () => {
    for (const [price, placedAt] of [[500, '2026-12-09T22:30:00Z'], [1000, '2026-12-09T23:30:00Z']] as const) {
      const { id } = await seed(2, price)
      const { body } = await quoted(id)
      const placed = await api('/orders', { ...body, customer: { ...input, customerName: 'Sort fixture' } }, { key: randomUUID() })
      expect(placed.status).toBe(200)
      const { number } = await placed.json() as OrderReceipt
      // Both orders fall on 10 December in Cairo, independent of the host timezone.
      await database().update(commerceOrders).set({ createdAt: new Date(placedAt) })
        .where(eq(commerceOrders.number, number))
    }
    const filtered = '/admin/orders?q=Sort+fixture&status=pending&from=2026-12-10&to=2026-12-10'
    const oldest = await api(filtered + '&sort=oldest', undefined, { cookie: staffCookie })
    expect(await oldest.json()).toMatchObject({ total: 2, page: 1, items: [{ subtotal: 500 }, { subtotal: 1000 }] })
    const highest = await api(filtered + '&sort=total-high&page=999', undefined, { cookie: staffCookie })
    expect(await highest.json()).toMatchObject({ total: 2, page: 1, items: [{ subtotal: 1000 }, { subtotal: 500 }] })
  })

  it('allows only one of two competing orders for the last unit', async () => {
    const { id } = await seed(1)
    const { body } = await quoted(id)
    const results = await Promise.all([api('/orders', body, { key: randomUUID() }), api('/orders', body, { key: randomUUID() })])
    expect(results.map(response => response.status).sort()).toEqual([200, 409])
    expect(await stock(id)).toBe(0)
    const rejected = results.find(item => item.status === 409)
    expect(await rejected?.json()).toMatchObject({ error: { code: 'OUT_OF_STOCK' } })
  })

  it('serializes an inventory edit with checkout and preserves the order snapshot when the SKU is archived', async () => {
    const { id, productId, slug } = await seed(1, 300)
    const [row] = await database().select().from(catalogProducts).where(eq(catalogProducts.id, productId))
    await database().update(catalogProducts).set({ category: 'shampoo', payload: { ...row.payload, type: 'everyday-shampoo' } })
      .where(eq(catalogProducts.id, productId))
    const path = '/admin/products/' + slug
    const skuPath = path + '/variants/' + id
    const auth = { cookie: ownerCookie, csrf: true }
    const { body } = await quoted(id)
    const [checkout, inventory] = await Promise.all([
      api('/orders', body, { key: randomUUID() }),
      api(skuPath, { version: 1, variant: { price: 350, stock: 1 } }, { ...auth, method: 'PATCH' }),
    ])
    expect([checkout.status, inventory.status].sort()).toEqual([200, 409])
    const winner = checkout.ok ? checkout : await quoted(id).then(({ body }) => api('/orders', body, { key: randomUUID() }))
    expect(winner.status).toBe(200)
    const order = await winner.json() as OrderReceipt
    const editor = await (await api(path, undefined, auth)).json() as { product: Product; version: number }
    const removed = await api(skuPath, { version: editor.version }, { ...auth, method: 'DELETE' })
    expect(removed.status).toBe(409)
    expect(await removed.json()).toMatchObject({ error: { code: 'VARIANT_IN_USE' } })
    expect((await api('/admin/products', { ...editor, product: { ...editor.product, active: false, status: 'archived' } }, { ...auth, method: 'PUT' })).status).toBe(200)
    expect((await change(order.number, 'pending', 'cancelled', { reason: 'Archive test' })).status).toBe(200)
    expect(await stock(id)).toBe(1)
    expect(await (await api('/admin/orders/' + order.number, undefined, auth)).json()).toMatchObject({
      items: [{ variantId: id, unitPrice: checkout.ok ? 300 : 350, deducted: 1, restored: 1 }],
    })
  })

  it('allows only one of two orders to use the last promotion redemption', async () => {
    const promo = 'LIMIT-' + run.toUpperCase()
    const promotion = { code: promo, kind: 'fixed', value: 50, active: true, usageLimit: 1, minSubtotal: 0, expiresAt: null }
    expect((await api('/admin/promos', promotion, { method: 'PUT', cookie: staffCookie, csrf: true })).status).toBe(403)
    expect((await api('/admin/promos', promotion, { method: 'PUT', cookie: ownerCookie, csrf: true })).status).toBe(200)
    const variants = await Promise.all([seed(1), seed(1)])
    const quotes = await Promise.all(variants.map(variant => quoted(variant.id, 1, promo)))
    const results = await Promise.all(quotes.map(({ body }) => api('/orders', body, { key: randomUUID() })))
    expect(results.map(response => response.status).sort()).toEqual([200, 422])
    expect((await Promise.all(variants.map(variant => stock(variant.id)))).sort()).toEqual([0, 1])
  })

  it('lets owners delete unused promotions and blocks staff', async () => {
    const unusedCode = 'UNUSED-' + run.toUpperCase()
    const promotion = { code: unusedCode, kind: 'fixed', value: 25, active: false, usageLimit: null, minSubtotal: 0, expiresAt: null }
    expect((await api('/admin/promos', promotion, { method: 'PUT', cookie: ownerCookie, csrf: true })).status).toBe(200)
    expect((await api('/admin/promos/' + unusedCode, undefined, { method: 'DELETE', cookie: staffCookie, csrf: true })).status).toBe(403)
    expect((await api('/admin/promos/' + unusedCode, undefined, { method: 'DELETE', cookie: ownerCookie, csrf: true })).status).toBe(200)
    expect(await database().select().from(commercePromos).where(eq(commercePromos.code, unusedCode))).toHaveLength(0)
  })

  it('lets owners configure delivery and rejects incomplete rate settings', async () => {
    const request = { code: 'aswan', fee: 80, daysMin: 3, daysMax: 5, active: true }
    const options = { method: 'PUT', cookie: ownerCookie, csrf: true }
    const [prior] = await database().select().from(deliveryZones).where(eq(deliveryZones.code, 'aswan'))
    try {
      expect((await api('/admin/delivery', { ...request, fee: null }, options)).status).toBe(400)
      expect((await api('/admin/delivery', request, { ...options, cookie: staffCookie })).status).toBe(403)
      expect((await api('/admin/delivery', request, options)).status).toBe(200)
      expect(await (await api('/delivery-zones')).json()).toEqual(expect.arrayContaining([
        expect.objectContaining({ code: 'aswan', fee: 80, daysMin: 3, daysMax: 5 }),
      ]))
      expect((await api('/admin/delivery/aswan', undefined, { method: 'DELETE', cookie: staffCookie, csrf: true })).status).toBe(403)
      const deactivated = await api('/admin/delivery/aswan', undefined, { method: 'DELETE', cookie: ownerCookie, csrf: true })
      expect(deactivated.status).toBe(200)
      expect(await deactivated.json()).toMatchObject({ code: 'aswan', active: false })
      expect(await (await api('/delivery-zones')).json()).not.toEqual(expect.arrayContaining([
        expect.objectContaining({ code: 'aswan' }),
      ]))
    } finally {
      if (prior) {
        await database().update(deliveryZones).set({
          active: prior.active, fee: prior.fee, daysMin: prior.daysMin, daysMax: prior.daysMax,
        }).where(eq(deliveryZones.code, 'aswan'))
      } else {
        await database().delete(deliveryZones).where(eq(deliveryZones.code, 'aswan'))
      }
    }
  })

  it('requires returned stock after dispatch and keeps unlimited inventory unchanged', async () => {
    const { id } = await seed(null)
    const { body } = await quoted(id)
    const placed = await api('/orders', body, { key: randomUUID() })
    const { number } = await placed.json() as OrderReceipt
    expect((await change(number, 'pending', 'confirmed')).status).toBe(200)
    expect((await api('/admin/orders/' + number + '/fulfillment', {
      courier: 'Test courier', courierReference: 'TEST-RETURN', fulfillmentNote: '',
    }, { method: 'PUT', cookie: ownerCookie, csrf: true })).status).toBe(200)
    expect((await change(number, 'confirmed', 'shipped')).status).toBe(200)
    const cleared = await api('/admin/orders/' + number + '/fulfillment', {
      courier: 'Test courier', courierReference: '', fulfillmentNote: '',
    }, { method: 'PUT', cookie: staffCookie, csrf: true })
    expect(cleared.status).toBe(422)
    expect(await cleared.json()).toMatchObject({ error: { code: 'COURIER_HANDOFF_REQUIRED' } })
    expect((await change(number, 'shipped', 'cancelled', { reason: 'Test refusal' })).status).toBe(422)
    expect((await change(number, 'shipped', 'cancelled', { reason: 'Test return', returned: true })).status).toBe(200)
    expect(await stock(id)).toBeNull()
  })

  it.each(['delivered', 'cancelled'] as const)('rotates private links and enforces the %s deadline', async terminal => {
    const { id } = await seed(2)
    const { body } = await quoted(id)
    const key = randomUUID()
    const receipt: OrderReceipt = await (await api('/orders', body, { key })).json()
    const { number, lookupToken } = receipt
    const issue = () => api('/orders/tracking-link', { number, lookupToken })
    const resolve = (privateToken: string) => api('/orders/tracking', { privateToken })
    const [row] = await database().select().from(commerceOrders).where(eq(commerceOrders.number, number))
    const saved = async () => (await database().select().from(commerceTrackingLinks)
      .where(eq(commerceTrackingLinks.orderId, row.id)))[0]
    expect((await api('/orders/tracking-link', { number })).status).toBe(400)
    const other = await (await api('/orders', body, { key: randomUUID() })).json()
    expect((await api('/orders/tracking-link', { number: other.number, lookupToken })).status).toBe(404)
    expect((await resolve(lookupToken)).status).toBe(404)
    const logs = [vi.spyOn(console, 'log'), vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
    const replies = await Promise.all([issue(), issue()])
    const tokens = await Promise.all(replies.map(async reply => {
      expect(reply.headers.get('cache-control')).toBe('no-store')
      const data = await reply.json()
      expect(Object.keys(data)).toEqual(['token'])
      expect(data.token).toMatch(/^[\w-]{43}$/)
      return data.token as string
    }))
    expect(new Set(tokens).size).toBe(2)
    const stored = await saved()
    expect(stored.trackingTokenExpiresAt).toBeNull()
    const active = tokens.find(token => createHash('sha256').update(token).digest('hex') === stored.trackingTokenHash)!
    expect(active).toBeTruthy()
    for (const token of tokens) expect(JSON.stringify(stored)).not.toContain(token)
    expect((await resolve(tokens.find(token => token !== active)!)).status).toBe(404)
    expect((await api('/orders/tracking', { privateToken: active, number: other.number })).status).toBe(400)
    const result = await resolve(active)
    expect(result.headers.get('cache-control')).toBe('no-store')
    const raw = await result.text()
    const logged = JSON.stringify(logs.map(spy => spy.mock.calls))
    for (const spy of logs) spy.mockRestore()
    for (const secret of [lookupToken, ...tokens, stored.trackingTokenHash]) expect(logged).not.toContain(secret)
    expect(JSON.parse(raw)).toMatchObject({ number, status: 'pending', events: [{ status: 'pending' }] })
    for (const value of [id, row.id, key, stored.trackingTokenHash, active, lookupToken, row.phone, ...Object.values(input)]) {
      expect(raw).not.toContain(value)
    }
    expect(await (await api('/orders/receipt', {}, { key })).json()).toEqual(receipt)
    expect(await stock(id)).toBe(0)
    if (terminal === 'delivered') {
      expect((await change(number, 'pending', 'confirmed')).status).toBe(200)
      expect((await api('/admin/orders/' + number + '/fulfillment', {
        courier: 'Test', courierReference: '1234', fulfillmentNote: 'Internal',
      }, { method: 'PUT', cookie: ownerCookie, csrf: true })).status).toBe(200)
      expect((await change(number, 'confirmed', 'shipped')).status).toBe(200)
      expect((await saved()).trackingTokenExpiresAt).toBeNull()
    }
    const finish = () => change(number, terminal === 'delivered' ? 'shipped' : 'pending', terminal, { reason: 'Private reason' })
    expect((await finish()).status).toBe(200)
    const events = await database().select().from(commerceOrderEvents).where(eq(commerceOrderEvents.orderId, row.id))
    const at = events.find(event => event.status === terminal)!.at
    const deadline = new Date(at.getTime() + 30 * 86400000)
    expect((await saved()).trackingTokenExpiresAt).toEqual(deadline)
    expect((await finish()).status).toBe(200)
    const finished = await (await resolve(active)).text()
    expect(JSON.parse(finished).status).toBe(terminal)
    expect(finished).not.toContain('Private reason')
    expect(finished).not.toContain('Internal')
    expect((await saved()).trackingTokenExpiresAt).toEqual(deadline)
    const replacement = (await (await issue()).json()).token
    expect((await saved()).trackingTokenExpiresAt).toEqual(deadline)
    expect((await resolve(active)).status).toBe(404)
    expect((await resolve(replacement)).status).toBe(200)
    await database().update(commerceTrackingLinks).set({ trackingTokenExpiresAt: new Date(0) })
      .where(eq(commerceTrackingLinks.orderId, row.id))
    const expired = await resolve(replacement)
    expect(expired.status).toBe(404)
    expect(await expired.json()).toMatchObject({ error: { code: 'TRACKING_LINK_EXPIRED' } })
  })

  it('throttles repeated failed lookups', async () => {
    const statuses: number[] = []
    for (let index = 0; index < 11; index++) statuses.push((await api('/orders/track', { number: 'QW-0000000000000000', phone: '01212345678' })).status)
    expect(statuses).toContain(404)
    expect(statuses.at(-1)).toBe(429)
  })
})

it('clears the deadline on active states and anchors a subsequent terminal deadline to its new event', () => {
  expect(trackingExpiry('delivered', new Date(0))).toEqual(new Date(30 * 86400000))
  for (const status of ['pending', 'confirmed', 'shipped', 'out_for_delivery'] as const) {
    expect(trackingExpiry(status, new Date(1))).toBeNull()
  }
  expect(trackingExpiry('cancelled', new Date(10000))).toEqual(new Date(30 * 86400000 + 10000))
})
