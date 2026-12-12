import { afterEach, describe, expect, it, vi } from 'vitest'
import { courierHandoffReady, egyptPhone, eligiblePromo, quotePriceChanged, totals, transitions, type Promo } from '../lib/commerce'
import { governorates } from '../config/delivery'
import { customerInput, quoteInput } from '../server/modules/commerce/schemas'
import { demoPin, demoSku, orderPlacementQuoteOnly, previewOrdersEnabled, productionOrdersEnabled } from '../config/demo'
import { checkoutQuoteOnly, orderTargetMatches, requireOrderPlacement } from '../server/modules/commerce/service'

afterEach(() => vi.unstubAllEnvs())

const promo: Promo = { code: 'EXAMPLE', kind: 'percent', value: 10, minSubtotal: 100, active: true, expiresAt: null, usageLimit: 2, usedCount: 0 }

describe('shared Neon Preview order placement', () => {
  it('permits pinned fixture orders only in opted-in Vercel Preview', () => {
    const host = 'example-pooler.neon.tech'
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL', '1')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_TARGET_ENV', 'preview')
    vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', '1')
    vi.stubEnv('QAWAM_NEON_DEMO', '1')
    vi.stubEnv('QAWAM_NEON_DEMO_BRANCH', demoPin('verified-branch'))
    vi.stubEnv('QAWAM_NEON_DEMO_TARGET', demoPin(host + '|5432|/neondb'))
    vi.stubEnv('DATABASE_URL', 'postgresql://' + host + '/neondb?sslmode=require')
    vi.stubEnv('QAWAM_PREVIEW_ORDERS', undefined)
    expect(orderPlacementQuoteOnly()).toBe(true)
    vi.stubEnv('QAWAM_PREVIEW_ORDERS', '1')
    expect(previewOrdersEnabled()).toBe(true)
    expect(requireOrderPlacement).not.toThrow()

    vi.stubEnv('VERCEL_ENV', 'production')
    expect(previewOrdersEnabled()).toBe(false)
    expect(requireOrderPlacement).toThrow('DEMO_ORDER_PLACEMENT_DISABLED')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_TARGET_ENV', 'custom')
    expect(requireOrderPlacement).toThrow('DEMO_ORDER_PLACEMENT_DISABLED')
    vi.stubEnv('VERCEL_TARGET_ENV', 'preview')
    vi.stubEnv('QAWAM_NEON_DEMO_TARGET', demoPin('wrong-endpoint'))
    expect(requireOrderPlacement).toThrow('DEMO_ORDER_PLACEMENT_DISABLED')
  })

  it('checks the database, schema and actual Neon branch together', async () => {
    const target = { branch: 'verified-branch', schema: 'public', database_name: 'neondb' }
    vi.stubEnv('QAWAM_NEON_DEMO_BRANCH', demoPin(target.branch))
    const execute = vi.fn().mockResolvedValue({ rows: [target] })
    const reader = { execute }
    expect(await orderTargetMatches(reader)).toBe(true)
    for (const mismatch of [{ branch: 'other-branch' }, { branch: null }, { schema: 'other' }, { database_name: 'other' }]) {
      execute.mockResolvedValueOnce({ rows: [{ ...target, ...mismatch }] })
      expect(await orderTargetMatches(reader)).toBe(false)
    }
  })
})

describe('commercial COD', () => {
  it('fails closed without an explicit Production opt-in and matching pinned target', async () => {
    const host = 'example-pooler.neon.tech'
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL', '1')
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_0OCuUOXPagYy05QSAlnkpnqbmuiV')
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VERCEL_TARGET_ENV', 'production')
    vi.stubEnv('QAWAM_NEON_DEMO', undefined)
    vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', undefined)
    vi.stubEnv('QAWAM_NEON_DEMO_TARGET', demoPin(host + '|5432|/neondb'))
    vi.stubEnv('QAWAM_NEON_DEMO_BRANCH', demoPin('approved-branch'))
    vi.stubEnv('DATABASE_URL', 'postgresql://' + host + '/neondb?sslmode=require')
    vi.stubEnv('QAWAM_COD_ENABLED', undefined)
    expect(await checkoutQuoteOnly()).toBe(true)
    expect(requireOrderPlacement).toThrow('ORDER_PLACEMENT_DISABLED')
    vi.stubEnv('QAWAM_COD_ENABLED', '1')
    expect(productionOrdersEnabled()).toBe(true)
    expect(requireOrderPlacement).not.toThrow()

    vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', '1')
    expect(productionOrdersEnabled()).toBe(false)
    vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', undefined)
    vi.stubEnv('DATABASE_URL', 'postgresql://wrong.neon.tech/neondb')
    expect(await checkoutQuoteOnly()).toBe(true)
    vi.stubEnv('DATABASE_URL', 'postgresql://' + host + '/neondb?sslmode=require')
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_other')
    expect(await checkoutQuoteOnly()).toBe(true)
    vi.stubEnv('VERCEL_PROJECT_ID', 'prj_0OCuUOXPagYy05QSAlnkpnqbmuiV')
    vi.stubEnv('VERCEL', undefined)
    expect(await checkoutQuoteOnly()).toBe(true)
  })

  it('identifies both reserved demo SKU families regardless of casing', () => {
    expect(demoSku('DEMO-LOCAL')).toBe(true)
    expect(demoSku(' demo-neon-fixture ')).toBe(true)
    expect(demoSku('SHOP-100')).toBe(false)
  })
})

describe('COD commerce rules', () => {
  it('requires both courier and customer-visible reference for shipping handoff', () => {
    expect(courierHandoffReady('', 'REF-1')).toBe(false)
    expect(courierHandoffReady('Courier', '  ')).toBe(false)
    expect(courierHandoffReady(' Courier ', ' REF-1 ')).toBe(true)
  })
  it.each(['01012345678', '+201012345678', '00201012345678', '201012345678', '٠١٠ ١٢٣٤ ٥٦٧٨', '۰۱۰ ۱۲۳۴ ۵۶۷۸'])('normalizes %s', value => {
    expect(egyptPhone(value)).toBe('+201012345678')
  })
  it.each(['01312345678', '0101234567', '+441012345678', '01012345678xyz'])('rejects %s', value => {
    expect(egyptPhone(value)).toBeUndefined()
  })
  it('requires an Egyptian phone, address, and a valid quantity', () => {
    expect(customerInput.safeParse({ customerName: 'Guest', phone: '111', city: 'Cairo', address: 'Street 10' }).success).toBe(false)
    expect(customerInput.safeParse({ customerName: 'Guest', phone: '01012345678', city: 'Cairo', address: 'Street 10' }).success).toBe(true)
    expect(quoteInput.safeParse({ zone: 'cairo', lines: [{ id: crypto.randomUUID(), qty: 21 }] }).success).toBe(false)
  })
  it('checks eligibility and applies the threshold after discount', () => {
    const now = new Date('2026-12-03T12:00:00Z')
    expect(eligiblePromo(promo, 1500, now)).toBe(true)
    expect(eligiblePromo({ ...promo, usedCount: 2 }, 1500, now)).toBe(false)
    expect(eligiblePromo({ ...promo, expiresAt: now }, 1500, now)).toBe(false)
    expect(eligiblePromo(promo, 99, now)).toBe(false)
    expect(totals(1500, 65, promo)).toMatchObject({ discount: 150, deliveryFee: 65, total: 1415, freeShippingRemaining: 150 })
    expect(totals(1500, 65)).toMatchObject({ deliveryFee: 0, total: 1500 })
    expect(totals(100, 65, { ...promo, kind: 'fixed', value: 250 })).toMatchObject({ discount: 100, total: 65 })
    expect(totals(151, 65, promo).discount).toBe(15)
  })
  it('uses the approved status graph and lists all 27 governorates', () => {
    expect(transitions.shipped).toEqual(['out_for_delivery', 'delivered', 'cancelled'])
    expect(transitions.pending).toEqual(['confirmed', 'cancelled'])
    expect(transitions.delivered).toEqual([])
    expect(transitions.cancelled).toEqual([])
    expect(Object.keys(governorates)).toHaveLength(27)
  })

  it('detects a stale bag price by variant ID even if quote display order changes', () => {
    const title = { en: 'Sample', ar: 'مثال' }
    const first = { id: 'one', qty: 1, sku: '1', title, option: title, image: null, unitPrice: 100 }
    const second = { ...first, id: 'two', sku: '2', unitPrice: 200 }
    const quote = { lines: [second, first] }
    expect(quotePriceChanged(quote, [{ id: 'one', price: 100 }, { id: 'two', price: 200 }])).toBe(false)
    expect(quotePriceChanged(quote, [{ id: 'one', price: 90 }, { id: 'two', price: 200 }])).toBe(true)
  })
})
