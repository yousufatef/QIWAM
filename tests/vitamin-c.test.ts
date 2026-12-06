import { describe, expect, it } from 'vitest'
import { currentVitaminCReview, vitaminCFingerprint } from '../server/modules/catalog/vitamin-c'
import type { Product, Variant } from '../lib/catalog/types'

const copy = { en: 'Test form', ar: 'صيغة اختبار' }
const variant: Variant = {
  id: 'variant-a', sku: 'SKU-A', pack: { amount: 30, unit: 'mL' }, stock: 4, price: 450, active: true, sortOrder: 0, images: [],
  vitaminCSource: { form: copy, concentration: 12.5, stabilityReference: 'private stability', claimsReference: 'private claim' },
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
    expect(currentVitaminCReview(product, { ...signed, vitaminCSource: { ...variant.vitaminCSource!, claimsReference: 'changed' } })).toBeUndefined()
    expect(currentVitaminCReview(product, variant)).toBeUndefined()
  })

  it('fails closed for missing, incomplete, conflicting and development-only evidence', () => {
    expect(vitaminCFingerprint(product, { ...variant, vitaminCSource: undefined })).toBeUndefined()
    expect(vitaminCFingerprint(product, { ...variant, vitaminCSource: { ...variant.vitaminCSource!, form: { ...copy, ar: '' } } })).toBeUndefined()
    expect(vitaminCFingerprint(product, { ...variant, vitaminCSource: { ...variant.vitaminCSource!, stabilityReference: ' ' } })).toBeUndefined()
    expect(vitaminCFingerprint(product, { ...variant, vitaminCSource: { ...variant.vitaminCSource!, concentration: 102 } })).toBeUndefined()
    expect(vitaminCFingerprint({ ...product, attributes: { concentration: 10 } }, variant)).toBeUndefined()
    expect(vitaminCFingerprint({ ...product, demoFixture: 'neon-development-v1' }, variant)).toBeUndefined()
  })

  it('requires the current linked label and matched identity for the approved launch template', () => {
    const launch = { ...product, slug: 'vitamin-c' }
    const linked = { ...variant, launchSlot: 'vitamin-c-1' }
    expect(vitaminCFingerprint(launch, linked)).toBeUndefined()
    const record = {
      data: { supplier: 'fixture', brand: 'fixture', sku: variant.sku, packAmount: 30, packUnit: 'mL' as const,
        stock: 4, price: 450, images: 'fixture photo', labelEvidence: 'private label' },
      updatedAt: '2026-12-06', updatedBy: 'staff', verifiedAt: '2026-12-06', verifiedBy: 'owner',
    }
    const sourced = { ...launch, plannedVariants: [{ key: 'vitamin-c-1', sourcing: record }] }
    const fingerprint = vitaminCFingerprint(sourced, linked)
    expect(fingerprint).toBeTruthy()
    expect(vitaminCFingerprint(sourced, { ...linked, pack: { amount: 60, unit: 'mL' } })).toBeUndefined()
    expect(vitaminCFingerprint({ ...launch, plannedVariants: [{ key: 'vitamin-c-1', sourcing: { ...record, verifiedAt: undefined } }] }, linked)).toBeUndefined()
    expect(vitaminCFingerprint({ ...launch, plannedVariants: [{ key: 'vitamin-c-1', sourcing: {
      ...record, data: { ...record.data, labelEvidence: 'new private label' },
    } }] }, linked)).not.toBe(fingerprint)
  })
})
