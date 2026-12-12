import { describe, expect, it } from 'vitest'
import { publicationReadiness } from '../lib/catalog/readiness'
import { neonFixture } from '../config/demo'
import type { Product } from '../lib/catalog/types'

const product: Product = {
  id: 'p1', slug: 'sample', category: 'facial-cleansers', type: 'gentle-hydrating', brand: 'brand-a',
  title: { en: 'Cleanser', ar: 'منظف' }, description: { en: 'Description', ar: 'وصف' },
  images: [{ url: 'https://example.test/image.webp', alt: { en: 'Bottle', ar: 'عبوة' } }],
  goals: [], attributes: { skinType: ['normal'] }, facts: [], variants: [{ id: 'v1', sku: 'SKU-1', pack: { amount: 100, unit: 'mL' }, price: 100, stock: 2, images: [], sortOrder: 0, active: true }],
  featured: false, imported: false, sortOrder: 0, active: false, createdAt: '2026-01-01T00:00:00.000Z',
}

describe('commercial publication readiness', () => {
  it('identifies complete content and valid catalog data', () => {
    const result = publicationReadiness(product, ['skinType'], ['brand-a'])
    expect(result.ready, JSON.stringify(result)).toBe(true)
    expect(result.checks.every(check => check.ready)).toBe(true)
  })

  it('allows a brandless product and blocks invalid assigned brands or incomplete publication data', () => {
    expect(publicationReadiness({ ...product, brand: undefined }, ['skinType'], []).ready).toBe(true)
    const result = publicationReadiness({ ...product, title: { en: '', ar: '' }, images: [], variants: [{ ...product.variants[0], price: 0, stock: 0 }] }, ['skinType'], [])
    expect(result.ready).toBe(false)
    expect(result.checks.filter(check => !check.ready).map(check => check.key)).toContain('Existing brand selected')
    expect(result.checks.filter(check => !check.ready).map(check => check.key)).toContain('At least one active option has a price and available stock')
    expect(result.checks.map(check => check.key).join(' ')).not.toContain('SKU')
  })

  it('never treats demo SKU fixtures as commercially approved', () => {
    const demo = { ...product, brand: 'qawam-demo', active: true, variants: [{ ...product.variants[0], sku: 'DEMO-SKU' }] }
    const result = publicationReadiness(demo, [], ['qawam-demo'])
    expect(result.ready).toBe(false)
    expect(result.checks.find(check => check.key === 'Demo fixtures are not approved for commercial publication')?.ready).toBe(false)
    expect(demo.active).toBe(true)
  })

  it('distinguishes owner-managed SKU text from persisted fixture identity', () => {
    const variant = { ...product.variants[0], sku: 'DEMO-DESIGN-100' }
    expect(publicationReadiness({ ...product, variants: [variant] }, ['skinType'], ['brand-a']).ready).toBe(true)
    const tagged: Product = { ...product, variants: [{ ...variant, demoFixture: neonFixture }] }
    expect(publicationReadiness(tagged, ['skinType'], ['brand-a']).ready).toBe(false)
  })
})
