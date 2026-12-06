import { createHash } from 'node:crypto'
import { plannedVariants } from '../../../config/assortment'
import { neonDemoBrand } from '../../../config/demo'
import { sourcingStatus } from '../../../lib/catalog/sourcing'
import type { Product, Variant } from '../../../lib/catalog/types'

const nonBlank = (value: unknown) => typeof value === 'string' && value.trim().length > 0

export function vitaminCFingerprint(product: Product, variant: Variant) {
  if (product.type !== 'vitamin-c' || product.category !== 'face-serums' || product.demoFixture ||
      variant.demoFixture || neonDemoBrand(product.brand)) return

  const source = variant.vitaminCSource
  if (!source || !nonBlank(source.form?.en) || !nonBlank(source.form?.ar) ||
      !Number.isFinite(source.concentration) || source.concentration <= 0 || source.concentration > 100 ||
      !nonBlank(source.stabilityReference) || !nonBlank(source.claimsReference)) return
  if (product.attributes.concentration !== undefined && product.attributes.concentration !== source.concentration) return

  const plan = product.plannedVariants?.find(item => item.key === variant.launchSlot)
  const planData = plan?.sourcing?.data
  if (variant.launchSlot || plannedVariants(product)?.length) {
    if (!plan || !planData || sourcingStatus(product, plan) !== 'Verified' || !nonBlank(planData.labelEvidence) ||
        planData.sku !== variant.sku || planData.packAmount !== variant.pack.amount || planData.packUnit !== variant.pack.unit) return
  }

  return createHash('sha256').update(JSON.stringify([
    product.id, product.slug, product.brand ?? null, product.category, product.type,
    variant.id, variant.sku, variant.pack.amount, variant.pack.unit, variant.launchSlot ?? null, planData?.labelEvidence ?? null,
    source.form.en.trim(), source.form.ar.trim(), source.concentration, source.stabilityReference.trim(), source.claimsReference.trim(),
  ])).digest('hex')
}

export function currentVitaminCReview(product: Product, variant: Variant) {
  const review = variant.vitaminCReview
  if (!review?.approvedBy || !review.approvedAt || !review.fingerprint) return
  if (review.fingerprint === vitaminCFingerprint(product, variant)) return review
}
