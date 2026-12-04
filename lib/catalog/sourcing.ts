import { categories } from '../../config/catalog'
import type { PlannedVariant, Product, SourcingData, Variant } from './types'

export const sourcingLabels = {
  supplier: 'Supplier name', brand: 'Brand', sku: 'Manufacturer/distributor SKU', barcode: 'Barcode',
  packAmount: 'Labeled pack amount', packUnit: 'Labeled pack unit', price: 'Selling price (EGP)',
  stock: 'Confirmed stock quantity', images: 'Image references', labelEvidence: 'Label evidence references',
  regulatoryEvidence: 'Regulatory evidence references', notes: 'Source notes',
} satisfies Record<keyof SourcingData, string>

export const sourcingStatuses = ['Pending', 'Partially Sourced', 'Ready for Review', 'Verified'] as const

const core = ['supplier', 'brand', 'sku', 'packAmount', 'packUnit', 'price', 'stock', 'images', 'labelEvidence'] as const
type SourcingProduct = Pick<Product, 'category' | 'type'>

export function needsRegulatoryEvidence(product: SourcingProduct) {
  return categories[product.category]?.department === 'health-wellness'
}

export function missingSourcing(product: SourcingProduct, data: SourcingData = {}) {
  const required: Array<keyof SourcingData> = [...core]
  if (needsRegulatoryEvidence(product)) required.push('regulatoryEvidence')
  return required.filter(field => data[field] === undefined)
}

export function sourcingStatus(product: SourcingProduct, plan: PlannedVariant) {
  const record = plan.sourcing
  if (!record || !Object.keys(record.data).length) return 'Pending'
  if (missingSourcing(product, record.data).length) return 'Partially Sourced'
  return record.verifiedAt && record.verifiedBy ? 'Verified' : 'Ready for Review'
}

export function sourcingSummary(products: Product[]) {
  const counts = { total: 0, Pending: 0, 'Partially Sourced': 0, 'Ready for Review': 0, Verified: 0, eligibleProducts: 0 }
  for (const product of products) {
    let eligible = false
    for (const plan of product.plannedVariants ?? []) {
      const status = sourcingStatus(product, plan)
      counts.total++
      counts[status]++
      eligible ||= status === 'Verified' && !product.variants.some(variant => variant.launchSlot === plan.key)
    }
    if (eligible) counts.eligibleProducts++
  }
  return counts
}

export function matchesSourcedVariant(variant: Variant, data: SourcingData) {
  return variant.sku === data.sku && variant.pack.amount === data.packAmount && variant.pack.unit === data.packUnit &&
    variant.price === data.price && variant.stock === data.stock
}
