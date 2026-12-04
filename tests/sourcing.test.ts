import { describe, expect, it } from 'vitest'
import { matchesSourcedVariant, missingSourcing, sourcingStatus, sourcingSummary } from '../lib/catalog/sourcing'
import type { PlannedVariant, Product, SourcingData, Variant } from '../lib/catalog/types'
import { exportSourcing, parseSourcingCsv } from '../server/modules/catalog/sourcing-csv'
import { sourcingDataInput } from '../server/modules/catalog/sourcing-schemas'

const complete: SourcingData = { brand: 'Fixture brand', supplier: 'Fixture supplier', sku: '+SAMPLE-01', barcode: '001122',
  packAmount: 900, packUnit: 'g', price: 700, stock: 0, images: 'photos:sample', labelEvidence: 'label:sample' }
const plan: PlannedVariant = { key: 'whey-isolate-1' }
const actor = 'test-actor'
const time = '2026-12-04T00:00:00.000Z'
const product: Product = {
  id: 'product', slug: 'whey-isolate', type: 'whey-isolate', category: 'protein-powders',
  title: { en: 'Whey Isolate', ar: 'واي إيزوليت' }, description: { en: '', ar: '' }, images: [], goals: [],
  attributes: {}, facts: [], active: false, imported: false, featured: false, sortOrder: 0,
  variants: [], plannedVariants: [plan], createdAt: time,
}
const entry = (data: SourcingData, verified = false): PlannedVariant => ({ ...plan, sourcing: {
  data, updatedBy: actor, updatedAt: time, ...(verified ? { verifiedBy: actor, verifiedAt: time } : {}),
} })

describe('sourcing readiness', () => {
  it('derives four statuses and accepts explicitly confirmed zero stock', () => {
    expect(sourcingStatus(product, plan)).toBe('Pending')
    expect(sourcingStatus(product, entry({ brand: 'Fixture' }))).toBe('Partially Sourced')
    expect(sourcingStatus(product, entry(complete))).toBe('Ready for Review')
    expect(sourcingStatus(product, entry(complete, true))).toBe('Verified')
    expect(missingSourcing(product, complete)).toEqual([])
    expect(missingSourcing({ category: 'omega-3', type: 'fish-oil' }, complete)).toContain('regulatoryEvidence')
    expect(sourcingSummary([{ ...product, plannedVariants: [entry(complete, true)] }]).eligibleProducts).toBe(1)
  })
  it('requires the commercial SKU and exact pack, price and stock to match the reviewed data', () => {
    const actual: Variant = { id: 'fixture', sku: '+SAMPLE-01', pack: { amount: 900, unit: 'g' }, price: 700,
      stock: 0, images: [], sortOrder: 0, active: false }
    expect(matchesSourcedVariant(actual, complete)).toBe(true)
    expect(matchesSourcedVariant({ ...actual, stock: null }, complete)).toBe(false)
    expect(matchesSourcedVariant({ ...actual, price: 701 }, complete)).toBe(false)
  })
  it('validates units, positive pack amounts and whole nonnegative stock and prices', () => {
    expect(sourcingDataInput.safeParse(complete).success).toBe(true)
    for (const invalid of [{ packAmount: 0 }, { packAmount: 1.5, packUnit: 'count' },
      { stock: -1 }, { price: 12.5 }, { images: 'http://example.test/a' }, { verifiedAt: time }]) {
      expect(sourcingDataInput.safeParse(invalid).success).toBe(false)
    }
  })
})

describe('sourcing CSV', () => {
  it('round trips fields, leading barcode zeroes, spreadsheet prefixes, quotes and multiline notes', () => {
    const data = { ...complete, supplier: 'مورد تجريبي', notes: 'Quoted "text", first line\nالسطر الثاني' }
    const csv = exportSourcing([{ product: { ...product, plannedVariants: [entry(data, true)] }, version: 2 }])
    expect(csv.charCodeAt(0)).toBe(0xfeff)
    expect(csv).toContain('"product_title","product_title_ar"')
    expect(csv).toContain("'+SAMPLE-01")
    const [parsed] = parseSourcingCsv(csv)
    expect(parsed).toMatchObject({ slug: product.slug, key: plan.key, version: 2, title: product.title, candidate: data })
    expect(parsed.candidate).not.toHaveProperty('verifiedBy')
  })
  it('leaves blank fields missing and rejects invalid columns and quote boundaries', () => {
    const csv = exportSourcing([{ product, version: 2 }])
    expect(parseSourcingCsv(csv)[0].candidate).toEqual({})
    expect(() => parseSourcingCsv(csv.replace('product_slug', 'other'))).toThrow()
    expect(() => parseSourcingCsv(csv + '"unfinished')).toThrow()
    expect(() => parseSourcingCsv(csv + 'one,two')).toThrow()
  })
  it('preserves read-only titles through spreadsheet text escaping', () => {
    const title = { en: '+Whey "Isolate"', ar: 'واي بروتين معزول' }
    expect(parseSourcingCsv(exportSourcing([{ product: { ...product, title }, version: 2 }]))[0].title).toEqual(title)
  })
})
