import { attributes, categories, factDefinitions, flavorLabels, goals } from '../../config/catalog'
import { defaultVariant, inStock, labelFacts, localized, normalizedMeasure, pricePerServing, sale, servingSize } from './rules'
import type { Copy, Fact, Locale, PublicProduct } from './types'

export type Filters = {
  department?: string; category?: string; brand?: string; goal?: string; type?: string;
  flavor?: string; skinType?: string[]; available?: boolean; sale?: boolean; price?: string; q?: string;
  sort?: 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'discount' | 'per-serving' | 'protein';
}

function band(price: number, selected?: string) {
  if (selected === 'under-500') return price < 500
  if (selected === '500-1000') return price >= 500 && price < 1000
  if (selected === '1000-2000') return price >= 1000 && price <= 2000
  if (selected === 'over-2000') return price > 2000
  return true
}

export function normalizeSearch(value: string) {
  return value.toLowerCase().normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16))
}

export function filterCatalog(products: PublicProduct[], filters: Filters, brands: Record<string, Copy> = {}) {
  const terms = normalizeSearch(filters.q ?? '').trim().split(/\s+/).filter(Boolean)
  const filtered = products.flatMap(product => {
    const skinTypes = product.attributes.skinType
    if ((filters.department && product.department !== filters.department) ||
        (filters.category && product.category !== filters.category) ||
        (filters.brand && product.brand !== filters.brand) ||
        (filters.goal && !product.goals.includes(filters.goal)) ||
        (filters.type && product.type !== filters.type) ||
        (filters.skinType?.length && (!Array.isArray(skinTypes) || !filters.skinType.some(type => skinTypes.includes(type))))) return []
    const category = categories[product.category]
    const searchIndex = terms.length ? normalizeSearch([
      ...Object.values(product.title), ...Object.values(category.label),
      ...Object.values(category.types[product.type]), ...Object.values(brands[product.brand ?? ''] ?? {}),
      ...product.goals.flatMap(goal => Object.values(goals[goal] ?? {})),
    ].join(' ')) : ''
    const matches = product.variants.filter(variant =>
      (!filters.flavor || variant.flavor === filters.flavor) && (!filters.available || inStock(variant)) &&
      (!filters.sale || sale(variant)) && band(variant.price, filters.price) &&
      terms.every(term => ['offers', 'offer', 'sale', 'عروض', 'عرض', 'خصم'].includes(term)
        ? sale(variant)
        : normalizeSearch(searchIndex + ' ' + (variant.flavor ? Object.values(flavorLabels[variant.flavor] ?? {}).join(' ') : '')).includes(term)),
    )
    const variant = defaultVariant(matches)
    return variant ? [{ product, variant, from: Math.min(...matches.map(item => item.price)) }] : []
  })
  const protein = (fact?: Fact) => fact ? normalizedMeasure(fact).amount : -1
  return filtered.sort((a, b) => {
    switch (filters.sort) {
      case 'newest': return b.product.createdAt.localeCompare(a.product.createdAt)
      case 'price-asc': return a.from - b.from
      case 'price-desc': return b.from - a.from
      case 'discount': return (b.variant.compareAt ?? b.variant.price) - b.variant.price - ((a.variant.compareAt ?? a.variant.price) - a.variant.price)
      case 'per-serving': return (pricePerServing(a.product, a.variant) ?? Number.MAX_SAFE_INTEGER) -
        (pricePerServing(b.product, b.variant) ?? Number.MAX_SAFE_INTEGER)
      case 'protein': return protein(labelFacts(b.product, b.variant).find(fact => fact.code === 'protein')) -
        protein(labelFacts(a.product, a.variant).find(fact => fact.code === 'protein'))
      default: return Number(b.product.featured) - Number(a.product.featured) || a.product.sortOrder - b.product.sortOrder
    }
  })
}

export function compareCatalog(a: PublicProduct, b: PublicProduct, locale: Locale, aSku?: string, bSku?: string) {
  const left = defaultVariant(a.variants, aSku)
  const right = defaultVariant(b.variants, bSku)
  if (!left || !right) return undefined
  const limited = a.category !== b.category
  const basis = (text: string | undefined) => {
    const match = text?.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(µg|mg|kg|ml|g|l)\b/)
    if (!match) return undefined
    const unit = match[2] === 'ml' ? 'mL' : match[2] === 'l' ? 'L' : match[2] as 'g' | 'kg' | 'mg' | 'µg'
    return normalizedMeasure({ amount: Number(match[1]), unit })
  }
  const aBasis = basis(servingSize(a, left)?.en)
  const bBasis = basis(servingSize(b, right)?.en)
  const matchingServing = aBasis && bBasis && aBasis.unit === bBasis.unit && aBasis.amount === bBasis.amount
  const aFacts = labelFacts(a, left)
  const bFacts = labelFacts(b, right)
  const sports = categories[a.category].department === 'sports-supplements'
  const rows = limited || (sports && !matchingServing) ? [] : [...new Set([...aFacts, ...bFacts].map(fact => fact.code))].flatMap(code => {
    const definition = factDefinitions[code]
    if (!Object.hasOwn(factDefinitions, code)) return []
    const x = aFacts.find(fact => fact.code === code)
    const y = bFacts.find(fact => fact.code === code)
    const nx = x && normalizedMeasure(x)
    const ny = y && normalizedMeasure(y)
    if (nx && ny && nx.unit !== ny.unit) return []
    let winner: 'a' | 'b' | 'tie' | null = null
    if (sports && matchingServing && definition.direction && nx && ny) {
      winner = nx.amount === ny.amount ? 'tie' : ((nx.amount > ny.amount) === (definition.direction === 'higher') ? 'a' : 'b')
    }
    return [{ code, label: definition.label[locale], a: x, b: y, winner }]
  })
  const ppA = !limited && sports ? pricePerServing(a, left) : undefined
  const ppB = !limited && sports ? pricePerServing(b, right) : undefined
  const servingWinner: 'a' | 'b' | 'tie' | null = matchingServing && ppA !== undefined && ppB !== undefined ?
    (ppA === ppB ? 'tie' : ppA < ppB ? 'a' : 'b') : null
  const properties = limited ? [] : Object.entries(attributes).flatMap(([key, field]) => {
    if (key === 'spfPlus') return []
    const display = (product: PublicProduct) => {
      const value = product.attributes[key]
      if (value === undefined) return undefined
      if (key === 'spf') return String(value) + (product.attributes.spfPlus === true ? '+' : '')
      if (field.kind === 'single' || field.kind === 'multiple') {
        return (Array.isArray(value) ? value : [String(value)]).map(code => localized(field.choices[code], locale)).filter(Boolean).join(' · ')
      }
      if (typeof value === 'boolean') return localized(value ? { en: 'Yes', ar: 'نعم' } : { en: 'No', ar: 'لا' }, locale)
      return String(value) + (field.kind === 'number' ? field.unit ?? '' : '')
    }
    const aValue = display(a)
    const bValue = display(b)
    return aValue || bValue ? [{ label: field.label[locale], aValue, bValue }] : []
  })
  return { limited, left, right, rows, properties, ppA, ppB, servingWinner }
}
