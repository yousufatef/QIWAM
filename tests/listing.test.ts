import { describe, expect, it } from 'vitest'
import { defaultTaxonomy } from '../config/catalog'
import { filterCatalog } from '../lib/catalog/discovery'
import { activeCatalogTaxonomy, categoryQuery, filterValues, listingQuery, resolveCatalogEmptyVariant } from '../lib/catalog/listing'
import { listingBadges, listingImages } from '../lib/catalog/listing-card'
import type { Image, PublicProduct, Variant } from '../lib/catalog/types'

const copy = (en: string, ar = en) => ({ en, ar })
const image = (url: string, ar: string): Image => ({ url, alt: copy('Test image', ar) })
const sku = (id: string, values: Partial<Variant> = {}): Variant => ({
  id, sku: id, price: 800, stock: 5, active: true, pack: { amount: 300, unit: 'g' }, images: [], sortOrder: 0, ...values,
})
const product = (slug: string, values: Partial<PublicProduct> = {}): PublicProduct => ({
  id: slug, slug, department: 'sports-supplements', category: 'protein-powders', type: 'whey-isolate',
  title: copy(slug), description: copy('Test product'), form: 'powder', brand: 'brand-a', images: [], goals: [],
  attributes: {}, facts: [], featured: false, imported: false, active: true, sortOrder: 0,
  createdAt: '2026-12-04', variants: [sku(slug)], ...values,
})

describe('catalog listing refinements', () => {
  it('keeps detail pages section-empty even when the whole catalog has no published products', () => {
    const resolve = (overrides: Partial<Parameters<typeof resolveCatalogEmptyVariant>[0]> = {}) =>
      resolveCatalogEmptyVariant({
        catalogCount: 4, sectionCount: 3, resultCount: 0, queryCount: 0, filterCount: 1,
        hasFilters: false, hasQuery: false, isSection: false, ...overrides,
      })

    expect(resolve({ catalogCount: 0, sectionCount: 0 })).toBe('catalog-empty')
    expect(resolve({ catalogCount: 0, sectionCount: 0, isSection: true })).toBe('section-empty')
    expect(resolve({ sectionCount: 0, isSection: true })).toBe('section-empty')
    expect(resolve({ hasFilters: true, queryCount: 2 })).toBe('filters-empty')
    expect(resolve({ hasQuery: true })).toBe('search-empty')
    expect(resolve({ resultCount: 1 })).toBeUndefined()
  })

  it('composes product form with a category, brand and variant filters, and counts only matching in-stock variants', () => {
    const rows = [
      product('matched', { variants: [
        sku('chocolate', { flavor: 'chocolate' }), sku('same-flavor', { flavor: 'chocolate', price: 850 }),
        sku('above-band', { flavor: 'vanilla', price: 1500 }), sku('sold-out', { flavor: 'strawberry', stock: 0 }),
      ] }),
      product('wrong-brand', { brand: 'brand-b' }), product('wrong-form', { form: 'liquid' }),
      product('missing-form', { form: undefined }), product('wrong-category', { category: 'creatine', type: 'creatine-monohydrate' }),
    ]
    const filters = { form: 'powder', brand: 'brand-a', category: 'protein-powders', price: '500-1000' } as const
    const matches = filterCatalog(rows, filters)
    expect(matches.map(item => item.product.slug)).toEqual(['matched'])
    expect(matches[0].optionCount).toEqual({ variants: 2, flavors: 1 })
    expect(filterCatalog(rows, { ...filters, available: true, flavor: 'strawberry' })).toEqual([])
    expect(filterCatalog(rows, { ...filters, available: true, flavor: 'chocolate' })[0].optionCount).toEqual({ variants: 2, flavors: 1 })
  })

  it('sorts the listing on the same price selected for the card', () => {
    const higher = product('higher', { variants: [sku('sold-out', { price: 250, stock: 0 }), sku('available', { price: 850 })] })
    const lower = product('lower')
    expect(filterCatalog([higher, lower], { sort: 'price-asc' }).map(hit => hit.variant.price)).toEqual([800, 850])
    expect(filterCatalog([higher, lower], { sort: 'price-desc' }).map(hit => hit.variant.price)).toEqual([850, 800])
  })

  it('round-trips form selections and preserves applicable filters across category navigation', () => {
    const current = filterValues({ form: 'powder', brand: 'brand-a', category: 'protein-powders', department: 'sports-supplements',
      price: '500-1000', available: 'true', q: 'واي', flavor: 'chocolate' })
    expect(new URLSearchParams(listingQuery(current)).get('form')).toBe('powder')
    const next = new URLSearchParams(categoryQuery(current, 'creatine'))
    expect(Object.fromEntries(next)).toEqual({ q: 'واي', brand: 'brand-a', form: 'powder', price: '500-1000', available: 'true' })
    expect(filterValues({ form: '__proto__' }).form).toBeUndefined()
  })

  it('shows only active taxonomy under active departments', () => {
    const taxonomy = defaultTaxonomy()
    const all = activeCatalogTaxonomy(taxonomy)
    expect(all.departments).toHaveLength(5)
    expect(all.categories).toHaveLength(18)
    const without = activeCatalogTaxonomy(taxonomy.map(row =>
      row.code === 'sports-supplements' || row.code === 'body-moisturizers' ? { ...row, active: false } : row))
    expect(without.departments).toHaveLength(4)
    expect(without.categories).toHaveLength(12)
  })

  it('prefers the selected SKU media and falls back to distinct product media and verified badge inputs', () => {
    const front = image('/test-sku-front.webp', 'واجهة العبوة')
    const back = image('/test-product-back.webp', 'ظهر العبوة')
    const item = product('card', { images: [front, back], badge: copy('Unreviewed claim') })
    const variant = sku('chosen', { images: [front], compareAt: 900 })
    expect(listingImages(item, variant)).toEqual({ primary: front, secondary: back })
    expect(listingImages({ ...item, images: [] }, sku('no-image'))).toEqual({ primary: undefined, secondary: undefined })
    expect(listingBadges(item, variant)).toEqual({ sale: true })
    expect(listingBadges({ ...item, previewOnly: true }, variant).sale).toBe(false)
    expect(listingBadges({ ...item, demoFixture: 'neon-development-v1', badge: copy('Development fixture', 'بيانات تجريبية') },
      sku('no-discount'))).toEqual({ sale: false })
  })
})
