import { createHash } from 'node:crypto'
import { labelFacts, servings, servingSize } from '../../../lib/catalog/rules.ts'
import { neonDemoBrand, neonDemoEnabled, neonFixture } from '../../../config/demo.ts'
import type { Product, Variant, Verification } from '../../../lib/catalog/types'

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value && typeof value === 'object') return Object.fromEntries(
    Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, canonical(item)]),
  )
  return value
}

function hash(value: unknown) {
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex')
}

export function productFingerprint(product: Product, variant: Variant) {
  return hash({
    productId: product.id, variantId: variant.id, sku: variant.sku, brand: product.brand,
    category: product.category, type: product.type, form: product.form, title: product.title, attributes: product.attributes,
    subtitle: product.subtitle, badge: product.badge, description: product.description, ingredients: product.ingredients,
    directions: product.directions, warnings: product.warnings, imported: product.imported,
    texture: product.texture, skinFeel: product.skinFeel, intendedUse: product.intendedUse,
    vegan: product.vegan, country: product.country,
    productImages: product.images, variantImages: variant.images,
    flavor: variant.flavor, label: variant.label, scent: variant.scent, pack: variant.pack, packCount: variant.packCount,
    servingSize: servingSize(product, variant), servings: servings(product, variant),
    facts: labelFacts(product, variant),
    options: variant.options && Object.keys(variant.options).length ? variant.options : undefined,
  })
}

export const reviewVersion = (record: Verification) => hash(record)

export function isCurrentApproval(product: Product, variant: Variant, record?: Verification, date = new Date()) {
  if (record?.status !== 'approved' || record.variantId !== variant.id ||
      (record.expiresOn && record.expiresOn < date.toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' })) ||
      record.fingerprint !== productFingerprint(product, variant)) return false
  if (record.fixture || product.demoFixture || variant.demoFixture || neonDemoBrand(product.brand)) {
    return neonDemoEnabled() && record.fixture === neonFixture && product.demoFixture === neonFixture &&
      variant.demoFixture === neonFixture && neonDemoBrand(product.brand)
  }
  return !!record.approvedBy && !!record.approvedAt
}
