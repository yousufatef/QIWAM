import { demoBrandSlug, demoSkuPrefix, neonDemoSkuPrefix, neonFixture } from '../../config/demo'
import { validateProduct, wellness } from './rules'
import type { CatalogContext, Product } from './types'

export type ReadinessCheck = { key: string; ready: boolean }

export function publicationReadiness(product: Product, optional: readonly string[], knownBrands: readonly string[], approvals: readonly { variantId: string; current: boolean }[] = [], context?: CatalogContext) {
  const images = [...product.images, ...product.variants.flatMap(variant => variant.images)]
  const activeVariants = product.variants.filter(variant => variant.active)
  const demo = product.demoFixture === neonFixture || product.brand === demoBrandSlug ||
    product.variants.some(variant => variant.sku.startsWith(demoSkuPrefix) || variant.sku.startsWith(neonDemoSkuPrefix))
  const categoryProblems = validateProduct(product, optional, true, context)
    .filter(problem => !['PRODUCT_TITLE_REQUIRED', 'NO_ACTIVE_VARIANTS'].includes(problem))
  const checks: ReadinessCheck[] = [
    { key: 'Product name is provided in English and Arabic', ready: Boolean(product.title.en.trim() && product.title.ar.trim()) },
    { key: 'Product description is provided in English and Arabic', ready: Boolean(product.description.en.trim() && product.description.ar.trim()) },
    ...(product.brand ? [{ key: 'Existing brand selected', ready: knownBrands.includes(product.brand) }] : []),
    { key: 'Secure image with English and Arabic alt text', ready: images.some(image => image.url.startsWith('https://') && image.alt.en.trim() && image.alt.ar.trim()) },
    { key: 'At least one active option has a price and available stock', ready: activeVariants.some(variant => variant.price > 0 && (variant.stock === null || variant.stock > 0)) },
    { key: 'Required product details are complete', ready: categoryProblems.length === 0 },
    ...(wellness(product, context) ? [{ key: 'Health & Wellness options have owner approval', ready: !activeVariants.length || activeVariants.every(variant => approvals.some(record => record.variantId === variant.id && record.current)) }] : []),
    ...(product.type === 'vitamin-c' ? [{ key: 'Vitamin C claims have owner approval', ready: !activeVariants.length || activeVariants.every(variant => Boolean(variant.vitaminCReview)) }] : []),
    { key: 'Demo fixtures are not approved for commercial publication', ready: !demo },
  ]
  return { checks, ready: checks.every(check => check.ready), categoryProblems }
}
