import { attributes, categories, factDefinitions, flavorLabels, goals } from '../../config/catalog'
import { attributeValueLabel, defaultVariant, inStock, labelFacts, localized, normalizedMeasure, pricePerServing, sale, servingSize } from './rules'
import { normalizeSearch } from './search-query'
import type { AttributeDefinition, AttributeValue, Copy, Fact, Locale, ProductForm, PublicProduct, Variant } from './types'

export { normalizeSearch } from './search-query'

export type Filters = {
  department?: string; category?: string; brand?: string; goal?: string; type?: string;
  form?: ProductForm; flavor?: string; skinType?: string[]; available?: boolean; sale?: boolean; price?: string; q?: string;
  sort?: 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'discount' | 'per-serving' | 'protein';
}

export function countListingOptions(variants: readonly Variant[]) {
  const sellable = variants.filter(variant => variant.active && inStock(variant))
  return { variants: sellable.length, flavors: new Set(sellable.flatMap(variant => variant.flavor ? [variant.flavor] : [])).size }
}

function band(price: number, selected?: string) {
  if (selected === 'under-500') return price < 500
  if (selected === '500-1000') return price >= 500 && price < 1000
  if (selected === '1000-2000') return price >= 1000 && price <= 2000
  if (selected === 'over-2000') return price > 2000
  return true
}

function attributeSearch(values: Record<string, AttributeValue>, definitions: Record<string, AttributeDefinition> = {}) {
  return Object.entries(values).flatMap(([code, value]) => {
    const definition = definitions[code]
    if (!definition) return []
    const tokens = Array.isArray(value) ? value : [String(value)]
    return [...Object.values(definition.label), ...tokens.flatMap(token => Object.values(definition.choices?.[token] ?? { en: token }))]
  })
}

export function filterCatalog(products: PublicProduct[], filters: Filters, brands: Record<string, Copy> = {}) {
  const terms = normalizeSearch(filters.q ?? '').trim().split(/\s+/).filter(Boolean)
  const filtered = products.flatMap(product => {
    if (terms.length && product.previewOnly) return []
    const skinTypes = product.attributes.skinType
    if ((filters.department && product.department !== filters.department) ||
        (filters.category && product.category !== filters.category) ||
        (filters.brand && product.brand !== filters.brand) ||
        (filters.goal && !product.goals.includes(filters.goal)) ||
        (filters.type && product.type !== filters.type) ||
        (filters.form && product.form !== filters.form) ||
        (filters.skinType?.length && (!Array.isArray(skinTypes) || !filters.skinType.some(type => skinTypes.includes(type))))) return []
    const category = categories[product.category]
    const searchIndex = terms.length ? normalizeSearch([
      ...Object.values(product.title), ...Object.values(product.categoryLabel ?? category?.label ?? {}),
      ...Object.values(product.typeLabel ?? category?.types[product.type] ?? {}), ...Object.values(brands[product.brand ?? ''] ?? {}),
      ...attributeSearch(product.attributes, product.attributeDefinitions),
      ...product.goals.flatMap(goal => Object.values(goals[goal] ?? {})),
    ].join(' ')) : ''
    const matches = product.variants.filter(variant =>
      (!filters.flavor || variant.flavor === filters.flavor || variant.options?.flavor === filters.flavor ||
        (Array.isArray(variant.options?.flavor) && variant.options.flavor.includes(filters.flavor))) && (!filters.available || inStock(variant)) &&
      (!filters.sale || sale(variant)) && band(variant.price, filters.price) &&
      terms.every(term => ['offers', 'offer', 'sale', 'عروض', 'عرض', 'خصم'].includes(term)
        ? sale(variant)
        : normalizeSearch(searchIndex + ' ' + (variant.flavor ? Object.values(variant.flavorLabel ?? flavorLabels[variant.flavor] ?? {}).join(' ') : '') + ' ' + attributeSearch(variant.options ?? {}, product.attributeDefinitions).join(' ')).includes(term)),
    )
    const variant = defaultVariant(matches)
    return variant ? [{ product, variant, from: Math.min(...matches.map(item => item.price)), optionCount: countListingOptions(matches) }] : []
  })
  const protein = (fact?: Fact) => fact ? normalizedMeasure(fact).amount : -1
  return filtered.sort((a, b) => {
    switch (filters.sort) {
      case 'newest': return b.product.createdAt.localeCompare(a.product.createdAt)
      case 'price-asc': return a.variant.price - b.variant.price
      case 'price-desc': return b.variant.price - a.variant.price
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
  const sports = a.department === 'sports-supplements'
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
  const properties = limited ? [] : Object.entries({ ...attributes, ...a.attributeDefinitions, ...b.attributeDefinitions }).flatMap(([key, field]) => {
    if (key === 'spfPlus') return []
    const display = (product: PublicProduct) => {
      const value = product.attributes[key]
      if (value === undefined) return undefined
      if (key === 'spf') return String(value) + (product.attributes.spfPlus === true ? '+' : '')
      return localized(attributeValueLabel(value, product.attributeDefinitions?.[key] ?? field), locale)
    }
    const aValue = display(a)
    const bValue = display(b)
    return aValue || bValue ? [{ label: field.label[locale], aValue, bValue }] : []
  })
  return { limited, left, right, rows, properties, ppA, ppB, servingWinner }
}
