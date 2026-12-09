import { variantLabel } from './copy'
import { inStock } from './rules'
import type { PublicProduct } from './types'

export function validateBag(products: PublicProduct[], lines: Array<{ kind: 'variant'; id: string; qty: number }>) {
  const requested = new Map<string, number>()
  for (const { id, qty } of lines) requested.set(id, Math.min(20, (requested.get(id) ?? 0) + qty))
  const removed: string[] = []
  const refreshed = [...requested].flatMap(([id, qty]) => {
    const product = products.find(item => item.variants.some(variant => variant.id === id))
    const variant = product?.variants.find(item => item.id === id)
    if (!product || !variant || !inStock(variant)) {
      removed.push(id)
      return []
    }
    return [{ kind: 'variant' as const, id, sku: variant.sku, slug: product.slug, price: variant.price, title: product.title,
      thumbnail: (variant.images[0] ?? product.images[0])?.url,
      maxQuantity: Math.min(20, variant.stock ?? 20),
      option: { en: variantLabel(variant, 'en'), ar: variantLabel(variant, 'ar') },
      qty: Math.min(qty, variant.stock ?? qty) }]
  })
  return { refreshed, removed }
}
