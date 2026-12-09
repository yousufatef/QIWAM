import { sale } from './rules'
import type { PublicProduct, Variant } from './types'

export function listingImages(product: PublicProduct, variant: Variant) {
  const [primary, ...remaining] = [...variant.images, ...product.images]
  return { primary, secondary: primary && remaining.find(image => image.url !== primary.url) }
}

export function listingBadges(product: PublicProduct, variant: Variant) {
  return { sale: !product.previewOnly && sale(variant) }
}
