import { createHash } from 'node:crypto'
import { neonDemoBrand } from '../../../config/demo'
import type { Product, Variant } from '../../../lib/catalog/types'

const nonBlank = (value: unknown) => typeof value === 'string' && value.trim().length > 0

export function vitaminCFingerprint(product: Product, variant: Variant) {
  if (product.type !== 'vitamin-c' || product.category !== 'face-serums' || product.demoFixture ||
      variant.demoFixture || neonDemoBrand(product.brand) || !variant.pack) return

  const evidence = variant.vitaminCEvidence
  if (!evidence || !nonBlank(evidence.form?.en) || !nonBlank(evidence.form?.ar) ||
      !Number.isFinite(evidence.concentration) || evidence.concentration <= 0 || evidence.concentration > 100 ||
      !nonBlank(evidence.stabilityReference) || !nonBlank(evidence.claimsReference)) return
  if (product.attributes.concentration !== undefined && product.attributes.concentration !== evidence.concentration) return

  return createHash('sha256').update(JSON.stringify([
    product.id, product.slug, product.brand ?? null, product.category, product.type,
    variant.id, variant.sku, variant.pack.amount, variant.pack.unit,
    evidence.form.en.trim(), evidence.form.ar.trim(), evidence.concentration, evidence.stabilityReference.trim(), evidence.claimsReference.trim(),
    ...(variant.options && Object.keys(variant.options).length ? [Object.entries(variant.options).sort(([a], [b]) => a.localeCompare(b))] : []),
  ])).digest('hex')
}

export function currentVitaminCReview(product: Product, variant: Variant) {
  const review = variant.vitaminCReview
  if (!review?.approvedBy || !review.approvedAt || !review.fingerprint) return
  if (review.fingerprint === vitaminCFingerprint(product, variant)) return review
}
