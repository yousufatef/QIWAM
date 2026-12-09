import { describe, expect, it } from 'vitest'
import { compareChoices, comparisonHref, matchCompareChoices } from '../lib/catalog/compare-selection'
import type { PublicProduct, Variant } from '../lib/catalog/types'

const sku = (id: string, overrides: Partial<Variant> = {}): Variant => ({
  id, sku: id, active: true, stock: 2, price: 500, pack: { amount: 850, unit: 'g' }, sortOrder: 0, images: [], ...overrides,
})
const product = (slug: string, overrides: Partial<PublicProduct> = {}): PublicProduct => ({
  id: slug, slug, department: 'sports-supplements', category: 'protein-powders', type: 'whey-isolate',
  title: { en: slug, ar: 'واي إيسولات' }, description: { en: '', ar: '' }, images: [], goals: [], attributes: {},
  facts: [], active: true, featured: false, imported: false, sortOrder: 0, createdAt: '2026-12-04',
  variants: [sku(slug)], ...overrides,
})

describe('comparison picker', () => {
  it('uses eligible catalog products, an available SKU, and SKU media before product media', () => {
    const image = { url: '/fixture.webp', alt: { en: 'Test', ar: 'مثال' } }
    const choices = compareChoices([
      product('anchor', { images: [image], variants: [sku('sold-out', { stock: 0 }), sku('chosen')] }),
      product('match', { variants: [sku('picked', { images: [image] })] }),
      product('inactive', { active: false }), product('preview', { previewOnly: true }),
      product('inactive-sku', { variants: [sku('inactive', { active: false })] }),
    ], 'ar')
    expect(choices).toMatchObject([
      { slug: 'anchor', sku: 'chosen', thumbnail: '/fixture.webp' },
      { slug: 'match', sku: 'picked', thumbnail: '/fixture.webp' },
    ])
  })

  it('excludes the current item and other categories and normalizes Arabic search', () => {
    const choices = compareChoices([product('anchor'), product('match'), product('unlike', { category: 'creatine' })], 'ar')
    expect(matchCompareChoices(choices, choices[0], ' وَاي إِيسُولات ').map(choice => choice.slug)).toEqual(['match'])
    expect(matchCompareChoices(choices, choices[0], 'not found')).toEqual([])
  })

  it('keeps eligible products from other categories available to the comparison page', () => {
    const choices = compareChoices([
      product('protein'),
      product('creatine', { category: 'creatine', type: 'creatine-monohydrate' }),
    ], 'en')
    expect(choices.map(choice => choice.slug)).toEqual(['protein', 'creatine'])
  })

  it('keeps ordered SKUs in a bilingual shareable URL and preserves existing tray links', () => {
    expect(comparisonHref('en', [])).toBe('/compare')
    expect(comparisonHref('en', ['a'])).toBe('/compare?a=a')
    expect(comparisonHref('en', ['a'], { aSku: 'chosen' })).toBe('/compare?a=a&aSku=chosen')
    const url = new URL(comparisonHref('ar', ['first', 'second'], { aSku: 'A+1', bSku: 'SKU 2' }), 'http://localhost')
    expect(url.pathname).toBe('/ar/compare')
    expect(Object.fromEntries(url.searchParams)).toEqual({ a: 'first', b: 'second', aSku: 'A+1', bSku: 'SKU 2' })
  })
})
