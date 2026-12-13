import { categories, productForms } from '../../config/catalog'
import { sorts } from './copy'
import type { Filters } from './discovery'
import { searchQueryLimit } from './search-query'
import type { ProductForm, TaxonomyRecord } from './types'

export type Query = Record<string, string | string[] | undefined>
export type CatalogEmptyVariant = 'catalog-empty' | 'section-empty' | 'filters-empty' | 'search-empty'
export const first = (value: Query[string]) => Array.isArray(value) ? value[0] : value
export const isProductForm = (value: unknown): value is ProductForm => typeof value === 'string' && Object.hasOwn(productForms, value)

export function resolveCatalogEmptyVariant({
  catalogCount, sectionCount, resultCount, queryCount, filterCount, hasFilters, hasQuery, isSection,
}: {
  catalogCount: number
  sectionCount: number
  resultCount: number
  queryCount: number
  filterCount: number
  hasFilters: boolean
  hasQuery: boolean
  isSection: boolean
}): CatalogEmptyVariant | undefined {
  if (resultCount > 0) return undefined
  if (catalogCount === 0) return isSection ? 'section-empty' : 'catalog-empty'
  if (sectionCount === 0) return 'section-empty'
  if (hasFilters && (queryCount > 0 || filterCount === 0)) return 'filters-empty'
  if (hasQuery) return 'search-empty'
  if (hasFilters) return 'filters-empty'
  return 'section-empty'
}

export function filterValues(query: Query): Filters {
  const sort = first(query.sort)
  const skin = Array.isArray(query.skinType) ? query.skinType : [query.skinType ?? '']
  const form = first(query.form)
  return {
    q: first(query.q)?.slice(0, searchQueryLimit),
    department: first(query.department), category: first(query.category), goal: first(query.goal), brand: first(query.brand),
    form: isProductForm(form) ? form : undefined, type: first(query.type), flavor: first(query.flavor), price: first(query.price),
    skinType: skin.flatMap(value => value.split(',')).filter(Boolean),
    available: first(query.available) === 'true', sale: first(query.sale) === 'true',
    sort: sort && Object.hasOwn(sorts, sort) ? sort as Filters['sort'] : undefined,
  }
}

export function listingQuery(filters: Filters, locked: Partial<Filters> = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) {
    if (Object.hasOwn(locked, key) || !value) continue
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, item)
    } else params.set(key, String(value))
  }
  return params.size ? '?' + params : ''
}

export function categoryQuery(filters: Filters, category: string) {
  const selection = { ...filters, department: undefined, category: undefined }
  if (filters.category !== category) {
    selection.type = selection.flavor = undefined
    selection.skinType = undefined
  }
  return listingQuery(selection)
}

export function activeCatalogTaxonomy(tree: TaxonomyRecord[]) {
  const departments = tree.filter(item => item.active && item.kind === 'department')
  const activeDepartments = new Set(departments.map(item => item.code))
  return {
    departments,
    categories: tree.filter(item => item.active && item.kind === 'category' && activeDepartments.has(item.department ?? categories[item.code]?.department)),
  }
}
