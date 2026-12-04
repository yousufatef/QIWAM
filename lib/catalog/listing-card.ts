import { localized, sale } from './rules'
import type { Locale, PublicProduct, Variant } from './types'

export function listingImages(product: PublicProduct, variant: Variant) {
  const [primary, ...remaining] = [...variant.images, ...product.images]
  return { primary, secondary: primary && remaining.find(image => image.url !== primary.url) }
}

export function listingBadges(product: PublicProduct, variant: Variant, locale: Locale) {
  return {
    sale: !product.previewOnly && sale(variant),
    fixture: product.demoFixture ? localized(product.badge, locale) : '',
  }
}
