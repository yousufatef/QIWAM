import { describe, expect, it } from 'vitest'
import { currentVitaminCReview, vitaminCFingerprint } from '../server/modules/catalog/vitamin-c'
import type { Product, Variant } from '../lib/catalog/types'

const copy = { en: 'Test form', ar: 'صيغة اختبار' }
const variant: Variant = {
  id: 'variant-a', sku: 'SKU-A', pack: { amount: 30, unit: 'mL' }, stock: 4, price: 450, active: true, sortOrder: 0, images: [],
  vitaminCEvidence: { form: copy, concentration: 12.5, stabilityReference: 'private stability', claimsReference: 'private claim' },
}
const product: Product = {
  id: 'product-a', slug: 'sku-review-test', category: 'face-serums', type: 'vitamin-c', brand: 'fixture-brand',
  title: copy, description: copy, images: [], goals: [], attributes: {}, facts: [], active: true,
  featured: false, imported: false, sortOrder: 0, createdAt: '2026-12-06', variants: [variant],
}

describe('Vitamin C evidence review', () => {
  it('binds the review to the exact SKU and evidence without binding routine price or stock edits', () => {
    const fingerprint = vitaminCFingerprint(product, variant)
    expect(fingerprint).toBeTruthy()
    const vitaminCReview = { fingerprint: fingerprint ?? '', approvedAt: '2026-12-06', approvedBy: 'owner' }
    const signed = { ...variant, vitaminCReview }
    expect(currentVitaminCReview(product, { ...signed, stock: 0, price: 900 })).toEqual(vitaminCReview)
    expect(currentVitaminCReview(product, { ...signed, sku: 'SKU-B' })).toBeUndefined()
    expect(currentVitaminCReview({ ...product, brand: 'other-brand' }, signed)).toBeUndefined()
    expect(currentVitaminCReview(product, { ...signed, vitaminCEvidence: { ...variant.vitaminCEvidence!, claimsReference: 'changed' } })).toBeUndefined()
    expect(currentVitaminCReview(product, variant)).toBeUndefined()
  })

  it('fails closed for missing, incomplete, conflicting and development-only evidence', () => {
    expect(vitaminCFingerprint(product, { ...variant, vitaminCEvidence: undefined })).toBeUndefined()
    expect(vitaminCFingerprint(product, { ...variant, vitaminCEvidence: { ...variant.vitaminCEvidence!, form: { ...copy, ar: '' } } })).toBeUndefined()
    expect(vitaminCFingerprint(product, { ...variant, vitaminCEvidence: { ...variant.vitaminCEvidence!, stabilityReference: ' ' } })).toBeUndefined()
    expect(vitaminCFingerprint(product, { ...variant, vitaminCEvidence: { ...variant.vitaminCEvidence!, concentration: 102 } })).toBeUndefined()
    expect(vitaminCFingerprint({ ...product, attributes: { concentration: 10 } }, variant)).toBeUndefined()
    expect(vitaminCFingerprint({ ...product, demoFixture: 'neon-development-v1' }, variant)).toBeUndefined()
  })

  it('reviews the owner-entered evidence against the exact SKU without a sourcing plan', () => {
    const launch = { ...product, slug: 'vitamin-c' }
    const fingerprint = vitaminCFingerprint(launch, variant)
    expect(fingerprint).toBeTruthy()
    expect(vitaminCFingerprint(launch, { ...variant, sku: 'SKU-B' })).not.toBe(fingerprint)
    expect(vitaminCFingerprint(launch, { ...variant, pack: { amount: 60, unit: 'mL' } })).not.toBe(fingerprint)
  })
})
