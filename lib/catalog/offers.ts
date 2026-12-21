import { defaultVariant, inStock, sale } from './rules'
import type { PublicProduct, Variant } from './types'

export type StoreOffer = { product: PublicProduct; variant: Variant }

export function eligibleOffers(products: PublicProduct[]): StoreOffer[] {
  return products.filter(product => product.active && !product.previewOnly).flatMap(product => {
    const variant = defaultVariant(product.variants.filter(item => item.active && inStock(item) && sale(item)))
    return variant ? [{ product, variant }] : []
  }).sort((a, b) => b.product.featured === a.product.featured
    ? b.variant.compareAt! - b.variant.price - (a.variant.compareAt! - a.variant.price)
    : Number(b.product.featured) - Number(a.product.featured))
}
