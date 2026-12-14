import { pathFor } from './copy'
import { normalizeSearch } from './search-query'
import { defaultVariant, localized } from './rules'
import type { Copy, Locale, PublicProduct } from './types'

export type CompareChoice = {
  slug: string; category: string; title: string; sku: string; price: number; available: boolean; thumbnail?: string; categoryLabel?: Copy
}

export function compareChoices(products: readonly PublicProduct[], locale: Locale): CompareChoice[] {
  return products.flatMap(product => {
    if (!product.active || product.previewOnly) return []
    const variant = defaultVariant(product.variants.filter(item => item.active))
    if (!variant) return []
    return [{
      slug: product.slug, category: product.category, title: localized(product.title, locale), sku: variant.sku,
      price: variant.price, available: variant.stock === null || variant.stock > 0,
      ...(product.categoryLabel ? { categoryLabel: product.categoryLabel } : {}),
      thumbnail: (variant.images[0] ?? product.images[0])?.url,
    }]
  })
}

export function matchCompareChoices(choices: readonly CompareChoice[], anchor: CompareChoice, query: string) {
  const terms = normalizeSearch(query).trim().split(/\s+/u).filter(Boolean)
  return choices.filter(choice => choice.slug !== anchor.slug && choice.category === anchor.category &&
    terms.every(term => normalizeSearch(choice.title).includes(term)))
}

export function comparisonHref(locale: Locale, [a, b]: readonly string[], selection?: { aSku: string; bSku?: string }) {
  return pathFor(locale, '/compare') + (a ? '?' + new URLSearchParams({ a, ...(b ? { b } : {}), ...selection }) : '')
}
