import { attributes, categories, factDefinitions, flavorLabels, goals } from '../../config/catalog.ts'
import type { AttributeDefinition, CatalogContext, AttributeValue, Copy, Fact, Measure, Product, Variant } from './types'

export const localized = (value: Copy | undefined, locale: 'en' | 'ar') => value?.[locale]?.trim() || value?.en?.trim() || ''
export const sale = (variant: Variant): variant is Variant & { compareAt: number } =>
  variant.compareAt !== undefined && variant.compareAt > variant.price
export const inStock = (variant: Variant) => variant.stock === null || variant.stock > 0
export const servings = (product: Product, variant: Variant) => variant.servings ?? product.servings
export const servingSize = (product: Product, variant: Variant) => variant.servingSize ?? product.servingSize
export const labelFacts = (product: Product, variant: Variant) => variant.facts ?? product.facts
export const wellness = (product: Pick<Product, 'category' | 'wellnessRequired'>, context?: CatalogContext) =>
  product.wellnessRequired === true || (context
    ? Boolean(context.categories[product.category]?.wellness)
    : categories[product.category]?.department === 'health-wellness')

export function normalizedMeasure({ amount, unit }: Measure): Measure {
  if (unit === 'kg') return { amount: amount * 1000, unit: 'g' }
  if (unit === 'L') return { amount: amount * 1000, unit: 'mL' }
  if (unit === 'mg') return { amount: amount / 1000, unit: 'g' }
  if (unit === 'µg') return { amount: amount / 1000000, unit: 'g' }
  return { amount, unit }
}

export function combination(variant: Variant) {
  const pack = variant.pack ? normalizedMeasure(variant.pack) : undefined
  const options = Object.entries(variant.options ?? {}).sort(([a], [b]) => a.localeCompare(b))
    .map(([code, value]) => [code, Array.isArray(value) ? [...value].sort() : value])
  return JSON.stringify([pack?.amount, pack?.unit, variant.flavor ?? '', localized(variant.scent, 'en').toLowerCase(),
    localized(variant.label, 'en').toLowerCase(), localized(variant.label, 'ar').toLowerCase(), variant.packCount ?? null, options])
}

export function pricePerServing(product: Product, variant: Variant) {
  const count = servings(product, variant)
  return count && count > 0 ? Math.round(variant.price * 100 / count) / 100 : undefined
}

export function sortedVariants<T extends Variant>(variants: readonly T[]) {
  return [...variants].sort((a, b) => a.sortOrder - b.sortOrder || a.sku.localeCompare(b.sku))
}

export function defaultVariant<T extends Variant>(variants: readonly T[], sku?: string) {
  const ordered = sortedVariants(variants)
  return ordered.find(variant => variant.sku === sku) ?? ordered.find(inStock) ?? ordered[0]
}

export function validAttribute(code: string, value: AttributeValue, field?: AttributeDefinition) {
  if (!field) return false
  switch (field.kind) {
    case 'text': return typeof value === 'string' && value.trim().length > 0
    case 'boolean': return typeof value === 'boolean'
    case 'number': return typeof value === 'number' && Number.isFinite(value) &&
      (field.unit !== '%' || (value >= 0 && value <= 100)) &&
      (code !== 'spf' || (Number.isInteger(value) && value > 0))
    case 'single': return typeof value === 'string' && Object.hasOwn(field.choices ?? {}, value)
    case 'multiple': return Array.isArray(value) && value.length > 0 &&
      new Set(value).size === value.length && value.every(choice => Object.hasOwn(field.choices ?? {}, choice))
  }
}

export function attributeValueLabel(value: AttributeValue, definition: AttributeDefinition | undefined): Copy {
  if (typeof value === 'boolean') return value ? { en: 'Yes', ar: 'نعم' } : { en: 'No', ar: 'لا' }
  const choices = Array.isArray(value) ? value : [String(value)]
  const format = (locale: 'en' | 'ar') => choices.map(choice =>
    localized(definition?.choices?.[choice], locale) || choice + (definition?.unit ?? ''),
  ).join(locale === 'ar' ? '، ' : ', ')
  return { en: format('en'), ar: format('ar') }
}

function factsValid(facts: Fact[]) {
  return new Set(facts.map(fact => fact.code)).size === facts.length && facts.every(fact =>
    Object.hasOwn(factDefinitions, fact.code) && factDefinitions[fact.code].units.includes(fact.unit) &&
    Number.isFinite(fact.amount) && fact.amount >= 0,
  )
}

export function validateProduct(product: Product, optional: readonly string[], publish = product.active, context?: CatalogContext) {
  const problems: string[] = []
  const definitions = context?.categories ?? categories
  const category = definitions[product.category]
  if (!Object.hasOwn(definitions, product.category) || !Object.hasOwn(category.types, product.type)) return ['INVALID_CATEGORY_TYPE']
  const fields = context?.attributes ?? attributes
  const variantFields = context?.categories[product.category]?.assignments?.filter(row => row.scope === 'variant') ?? []
  const allowed = new Set([...category.required, ...optional])
  if (product.goals.some(goal => !Object.hasOwn(goals, goal))) problems.push('INVALID_GOAL')
  for (const [code, value] of Object.entries(product.attributes)) {
    if (!allowed.has(code) || !validAttribute(code, value, fields[code])) problems.push('INVALID_ATTRIBUTE:' + code)
  }
  if (!factsValid(product.facts)) problems.push('INVALID_LABEL_FACTS')
  if (new Set(product.variants.map(variant => variant.sku)).size !== product.variants.length ||
      new Set(product.variants.map(variant => variant.id)).size !== product.variants.length ||
      new Set(product.variants.filter(row => row.status !== 'archived').map(combination)).size !== product.variants.filter(row => row.status !== 'archived').length) problems.push('DUPLICATE_VARIANT')
  const active = product.variants.filter(variant => variant.active)
  if (publish) {
    if (!product.title.en.trim()) problems.push('PRODUCT_TITLE_REQUIRED')
    if (!active.length) problems.push('NO_ACTIVE_VARIANTS')
    for (const code of category.required) {
      if (!Object.hasOwn(product.attributes, code)) problems.push('ATTRIBUTE_REQUIRED:' + code)
    }
    if (product.category === 'facial-sunscreens' && (product.attributes.untinted !== true ||
      product.attributes.finish !== (product.type === 'matte-sunscreen' ? 'matte' : 'hydrating'))) problems.push('SUNSCREEN_TYPE_MISMATCH')
    if (product.category === 'conditioner' && product.attributes.useMode !== 'rinse-out') problems.push('RINSE_OUT_REQUIRED')
    if (product.category === 'leave-in-care' && product.attributes.useMode !== 'leave-in') problems.push('LEAVE_IN_REQUIRED')
    if (product.category === 'underarm-care' &&
        product.attributes.underarmFunction !== (product.type === 'deodorant' ? 'odor' : 'sweat')) problems.push('UNDERARM_FUNCTION_MISMATCH')
    if (product.category === 'body-moisturizers' && ![product.texture, product.skinFeel, product.intendedUse]
      .every(value => value?.en.trim() && value.ar.trim())) problems.push('MOISTURIZER_DETAILS_REQUIRED')
  }
  for (const variant of product.variants) {
    const sku = variant.sku
    if (variant.facts && !factsValid(variant.facts)) problems.push('INVALID_LABEL_FACTS:' + sku)
    if (variant.compareAt !== undefined && variant.compareAt <= variant.price) problems.push('INVALID_COMPARE_AT:' + sku)
    if (variant.flavor && !Object.hasOwn(context ? context.attributes.flavor?.choices ?? {} : flavorLabels, variant.flavor)) problems.push('INVALID_FLAVOR:' + sku)
    for (const [code, value] of Object.entries(variant.options ?? {})) {
      if (!variantFields.some(row => row.attribute === code) || !validAttribute(code, value, fields[code])) {
        problems.push('INVALID_VARIANT_OPTION:' + sku + ':' + code)
      }
    }
    if (!variant.active) continue
    for (const field of variantFields) {
      if (field.required && !Object.hasOwn(variant.options ?? {}, field.attribute)) problems.push('VARIANT_OPTION_REQUIRED:' + sku + ':' + field.attribute)
    }
    if ((!context || context.categories[product.category].pack || wellness(product, context)) && !variant.pack) problems.push('PACK_REQUIRED:' + sku)
    const factCodes = labelFacts(product, variant).map(fact => fact.code)
    if (category.serving && (!servingSize(product, variant)?.en.trim() || !servings(product, variant))) problems.push('SERVING_REQUIRED:' + sku)
    if (category.flavor && !variant.flavor) problems.push('FLAVOR_REQUIRED:' + sku)
    if (product.category === 'creatine' && variant.flavor !== 'unflavored') problems.push('UNFLAVORED_REQUIRED:' + sku)
    for (const code of category.facts) {
      if (!factCodes.includes(code)) problems.push('FACT_REQUIRED:' + sku + ':' + code)
    }
    if (product.type === 'caffeinated-powder' && !labelFacts(product, variant).some(fact => fact.code === 'caffeine' && fact.amount > 0)) {
      problems.push('POSITIVE_CAFFEINE_REQUIRED:' + sku)
    }
    if (wellness(product, context) && !variant.packCount) problems.push('PACK_COUNT_REQUIRED:' + sku)
    if (variant.pack?.unit === 'count' && variant.packCount !== undefined && variant.packCount !== variant.pack.amount) {
      problems.push('PACK_COUNT_MISMATCH:' + sku)
    }
    if (product.type === 'multivitamin' && !factCodes.length) problems.push('NUTRIENTS_REQUIRED:' + sku)
    if (product.type === 'vitamin-d3' && (!factCodes.includes('vitamin-d3') || !product.warnings?.en.trim())) problems.push('VITAMIN_D3_LABEL_REQUIRED:' + sku)
    if (product.type === 'vitamin-c') {
      const evidence = variant.vitaminCEvidence
      if (!evidence || !evidence.form.en.trim() || !evidence.form.ar.trim() || evidence.concentration <= 0 ||
          !evidence.stabilityReference.trim() || !evidence.claimsReference.trim()) problems.push('VITAMIN_C_EVIDENCE_REQUIRED:' + sku)
      if (evidence && typeof product.attributes.concentration === 'number' &&
          product.attributes.concentration !== evidence.concentration) problems.push('VITAMIN_C_CONCENTRATION_MISMATCH:' + sku)
    }
  }
  return problems
}
