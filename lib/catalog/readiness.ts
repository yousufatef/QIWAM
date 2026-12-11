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
    { key: 'Bilingual product name and description', ready: Boolean(product.title.en.trim() && product.title.ar.trim() && product.description.en.trim() && product.description.ar.trim()) },
    ...(product.brand ? [{ key: 'Existing brand selected', ready: knownBrands.includes(product.brand) }] : []),
    { key: 'Secure image with English and Arabic alt text', ready: images.some(image => image.url.startsWith('https://') && image.alt.en.trim() && image.alt.ar.trim()) },
    { key: 'Active SKU has positive price and available stock', ready: activeVariants.some(variant => variant.price > 0 && (variant.stock === null || variant.stock > 0)) },
    { key: 'Category and SKU requirements are valid', ready: categoryProblems.length === 0 },
    { key: 'Exact SKU approvals are current', ready: !activeVariants.length || (!wellness(product, context) || activeVariants.every(variant => approvals.some(record => record.variantId === variant.id && record.current))) && (product.type !== 'vitamin-c' || activeVariants.every(variant => Boolean(variant.vitaminCReview))) },
    { key: 'Demo fixtures are not approved for commercial publication', ready: !demo },
  ]
  return { checks, ready: checks.every(check => check.ready), categoryProblems }
}
