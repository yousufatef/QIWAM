import { and, eq, sql } from 'drizzle-orm'
import { attributes as legacyAttributes, categories as legacyCategories, defaultTaxonomy, flavorLabels } from '../../../config/catalog'
import type { Actor, AttributeAssignment, AttributeDefinition, CatalogContext, CategoryPolicy, Copy, TaxonomyRecord } from '../../../lib/catalog/types'
import { validAttribute } from '../../../lib/catalog/rules'
import { database } from '../../db'
import { catalogAttributeDefinitions, catalogBrands, catalogCategoryAttributes, catalogCategoryDefinitions, catalogCategoryTypes, catalogDepartments, catalogProducts, catalogSlugs, catalogVariants } from '../../db/schema'
import { CatalogError } from '../../shared/errors'
import { attachManagedMedia, markRemovedMediaForDeletion } from '../media/references'
import { lockCatalog, type Transaction } from './lock'

export const wellnessDepartment = 'health-wellness'
const defaultPolicy: CategoryPolicy = { facts: [], serving: false, flavor: false, wellness: false, pack: false }
type Reader = Transaction | ReturnType<typeof database>
type SlugKind = typeof catalogSlugs.$inferSelect.kind

export function requireCatalogOwner(actor: Actor) {
  if (actor.role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
}

export async function catalogContext(reader?: Reader): Promise<CatalogContext> {
  if (!reader && !process.env.DATABASE_URL) return {
    attributes: { ...legacyAttributes, flavor: { label: { en: 'Flavor', ar: 'النكهة' }, kind: 'single', choices: flavorLabels } },
    categories: Object.fromEntries(Object.entries(legacyCategories).map(([code, category]) =>
      [code, { ...category, pack: true, wellness: category.department === wellnessDepartment }])),
  }
  const db = reader ?? database()
  const categories = await db.select().from(catalogCategoryDefinitions)
  const types = await db.select().from(catalogCategoryTypes).orderBy(catalogCategoryTypes.code)
  const fields = await db.select().from(catalogAttributeDefinitions).orderBy(catalogAttributeDefinitions.code)
  const assignments = await db.select().from(catalogCategoryAttributes).orderBy(catalogCategoryAttributes.sortOrder, catalogCategoryAttributes.attribute)
  return {
    attributes: Object.fromEntries(fields.map(({ code, label, kind, choices, unit }) =>
      [code, { label, kind, choices: choices ?? undefined, unit: unit ?? undefined }])),
    categories: Object.fromEntries(categories.map(({ code, label, department, policy }) => {
      const assigned = assignments.filter(row => row.category === code)
      return [code, {
        ...policy, department, label,
        types: Object.fromEntries(types.filter(row => row.category === code).map(row => [row.code, row.label])),
        required: assigned.filter(row => row.scope === 'product' && row.required).map(row => row.attribute),
        optional: assigned.filter(row => row.scope === 'product' && !row.required).map(row => row.attribute),
        assignments: assigned.map(({ attribute, scope, required, sortOrder }) => ({ attribute, scope, required, sortOrder })),
      }]
    })),
  }
}

export async function slugRecords(reader?: Reader) {
  if (!reader && !process.env.DATABASE_URL) return []
  const slugs = await (reader ?? database()).select().from(catalogSlugs)
  return slugs.map(row => ({ kind: row.kind, slug: row.slug, code: row[row.kind]!, canonical: row.canonical }))
}

export async function resolveCatalogSlugs<T extends { department?: string; category?: string; brand?: string }>(filters: T): Promise<T> {
  if (!filters.department && !filters.category && !filters.brand) return filters
  const slugs = await slugRecords()
  const resolved = { ...filters }
  for (const kind of ['department', 'category', 'brand'] as const) {
    if (resolved[kind]) resolved[kind] = slugs.find(row => row.kind === kind && row.slug === resolved[kind])?.code ?? resolved[kind]
  }
  return resolved
}

export async function taxonomy(reader?: Reader, slugs?: Awaited<ReturnType<typeof slugRecords>>): Promise<TaxonomyRecord[]> {
  if (!reader && !process.env.DATABASE_URL) return defaultTaxonomy()
  const db = reader ?? database()
  const departments = await db.select().from(catalogDepartments)
  const categories = await db.select().from(catalogCategoryDefinitions)
  const routes = slugs ?? await slugRecords(db)
  const records = [
    ...departments.map(row => ({ ...row, kind: 'department' as const })),
    ...categories.map(({ code, department, label, intro, image, sortOrder, active, policy }) =>
      ({ code, department, label, intro, image, sortOrder, active, defaultType: policy.defaultType, kind: 'category' as const })),
  ]
  return records.map(row => ({
    ...row, image: row.image ?? undefined, intro: row.intro ?? undefined,
    slug: routes.find(slug => slug.kind === row.kind && slug.code === row.code && slug.canonical)?.slug ?? row.code,
  })).sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code))
}

async function saveSlug(tx: Transaction, kind: SlugKind, code: string, slug: string) {
  const [existing] = await tx.select().from(catalogSlugs).where(and(eq(catalogSlugs.kind, kind), eq(catalogSlugs.slug, slug)))
  if (existing && existing[kind] !== code) throw new CatalogError(409, 'CATALOG_SLUG_IN_USE')
  await tx.update(catalogSlugs).set({ canonical: false }).where(and(eq(catalogSlugs.kind, kind), eq(catalogSlugs[kind], code)))
  await tx.insert(catalogSlugs).values({ kind, slug, [kind]: code, canonical: true })
    .onConflictDoUpdate({ target: [catalogSlugs.kind, catalogSlugs.slug], set: { canonical: true } })
}

export async function saveTaxonomy(actor: Actor, record: TaxonomyRecord, mode: 'create' | 'update') {
  requireCatalogOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const table = record.kind === 'department' ? catalogDepartments : catalogCategoryDefinitions
    const [current] = await tx.select().from(table).where(eq(table.code, record.code))
    if (mode === 'create' && current) throw new CatalogError(409, 'TAXONOMY_EXISTS')
    if (mode === 'update' && !current) throw new CatalogError(404, 'TAXONOMY_NOT_FOUND')
    const values = { code: record.code, label: record.label, intro: record.intro ?? null, image: record.image ?? null, active: record.active, sortOrder: record.sortOrder }
    if (record.kind === 'department') {
      await tx.insert(catalogDepartments).values(values).onConflictDoUpdate({ target: catalogDepartments.code, set: values })
    } else {
      const [previous] = await tx.select().from(catalogCategoryDefinitions).where(eq(catalogCategoryDefinitions.code, record.code))
      const department = record.department ?? previous?.department
      if (!department || !(await tx.select().from(catalogDepartments).where(eq(catalogDepartments.code, department))).length) {
        throw new CatalogError(422, 'INVALID_DEPARTMENT')
      }
      const policy = previous?.policy ?? defaultPolicy
      if (!policy.wellness && department === wellnessDepartment && previous) {
        const active = (await productsIn(tx, record.code)).filter(row => row.payload.active)
        if (active.length) throw new CatalogError(409, 'UNPUBLISH_BEFORE_WELLNESS_MOVE', active.map(row => row.slug))
      }
      const defaultType = record.defaultType ?? policy.defaultType ?? (previous ? undefined : 'general')
      if (record.defaultType && (previous
        ? !(await tx.select().from(catalogCategoryTypes).where(and(eq(catalogCategoryTypes.category, record.code), eq(catalogCategoryTypes.code, record.defaultType)))).length
        : record.defaultType !== 'general')) throw new CatalogError(422, 'INVALID_CATEGORY_TYPE')
      const category = { ...values, department, policy: { ...policy, defaultType, wellness: policy.wellness || department === wellnessDepartment } }
      await tx.insert(catalogCategoryDefinitions).values(category).onConflictDoUpdate({ target: catalogCategoryDefinitions.code, set: category })
      if (!previous) await tx.insert(catalogCategoryTypes).values({ category: record.code, code: 'general', label: { en: 'General', ar: 'عام' } })
    }
    const canonical = (await slugRecords(tx)).find(row => row.kind === record.kind && row.code === record.code && row.canonical)
    if (!current && record.slug && record.slug !== record.code) await saveSlug(tx, record.kind, record.code, record.code)
    await saveSlug(tx, record.kind, record.code, record.slug ?? canonical?.slug ?? record.code)
    await attachManagedMedia(tx, record.image ? [record.image] : [])
    await markRemovedMediaForDeletion(tx, current?.image ? [current.image] : [], record.image ? [record.image] : [])
    return (await taxonomy(tx)).find(row => row.kind === record.kind && row.code === record.code)!
  })
}

export async function removeTaxonomy(actor: Actor, kind: TaxonomyRecord['kind'], code: string, deactivate = false) {
  requireCatalogOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const table = kind === 'department' ? catalogDepartments : catalogCategoryDefinitions
    const [current] = await tx.select().from(table).where(eq(table.code, code))
    if (!current) throw new CatalogError(404, 'TAXONOMY_NOT_FOUND')
    if (deactivate) {
      await tx.update(table).set({ active: false }).where(eq(table.code, code))
      return { ...current, kind, active: false }
    }
    const blockers = kind === 'department'
      ? (await tx.select().from(catalogCategoryDefinitions).where(eq(catalogCategoryDefinitions.department, code))).map(row => row.code)
      : (await productsIn(tx, code)).map(row => row.slug)
    if (blockers.length) throw new CatalogError(409, 'TAXONOMY_IN_USE', blockers)
    await tx.delete(table).where(eq(table.code, code))
    await markRemovedMediaForDeletion(tx, current.image ? [current.image] : [])
    return { ok: true }
  })
}

function productsIn(tx: Transaction, category: string) {
  return tx.select().from(catalogProducts).where(eq(catalogProducts.category, category))
}

type BrandWrite = Omit<typeof catalogBrands.$inferInsert, 'slug'> & { slug: string }

export async function writeBrand(actor: Actor, code: string, value: BrandWrite, mode: 'create' | 'update' | 'upsert') {
  requireCatalogOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [previous] = await tx.select().from(catalogBrands).where(eq(catalogBrands.slug, code))
    if (mode === 'create' && previous) throw new CatalogError(409, 'BRAND_EXISTS')
    if (mode === 'update' && !previous) throw new CatalogError(404, 'BRAND_NOT_FOUND')
    const fields = {
      name: value.name, country: value.country ?? null, description: value.description ?? null,
      logo: value.logoImage?.url ?? value.logo ?? null, logoImage: value.logoImage ?? null, active: value.active ?? previous?.active ?? true,
    }
    const [brand] = await tx.insert(catalogBrands).values({ slug: code, ...fields })
      .onConflictDoUpdate({ target: catalogBrands.slug, set: fields }).returning()
    const images = fields.logoImage ? [fields.logoImage] : fields.logo ? [{ url: fields.logo, alt: fields.name }] : []
    const oldImages = previous?.logoImage ? [previous.logoImage] : previous?.logo ? [{ url: previous.logo, alt: previous.name }] : []
    const canonical = mode === 'upsert' && previous
      ? (await slugRecords(tx)).find(row => row.kind === 'brand' && row.code === code && row.canonical)?.slug
      : undefined
    await saveSlug(tx, 'brand', code, canonical ?? value.slug)
    await attachManagedMedia(tx, images)
    await markRemovedMediaForDeletion(tx, oldImages, images)
    return { ...brand, publicSlug: canonical ?? value.slug }
  })
}

export async function writeType(actor: Actor, category: string, code: string, label: Copy | null, create = false) {
  requireCatalogOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const { categories } = await catalogContext(tx)
    if (!Object.hasOwn(categories, category)) throw new CatalogError(404, 'CATEGORY_NOT_FOUND')
    const definition = categories[category]
    const exists = Object.hasOwn(definition.types, code)
    if (create && code === 'vitamin-c') throw new CatalogError(409, 'CATEGORY_TYPE_REQUIRED')
    if (create && exists) throw new CatalogError(409, 'CATEGORY_TYPE_EXISTS')
    if (!create && !exists) throw new CatalogError(404, 'CATEGORY_TYPE_NOT_FOUND')
    const match = and(eq(catalogCategoryTypes.category, category), eq(catalogCategoryTypes.code, code))
    if (label) {
      if (create) await tx.insert(catalogCategoryTypes).values({ category, code, label })
      else await tx.update(catalogCategoryTypes).set({ label }).where(match)
      return { code, label }
    }
    if (Object.keys(definition.types).length === 1 || (category === 'face-serums' && code === 'vitamin-c')) {
      throw new CatalogError(409, 'CATEGORY_TYPE_REQUIRED')
    }
    const blockers = (await productsIn(tx, category)).filter(row => row.payload.type === code)
    if (blockers.length) throw new CatalogError(409, 'CATEGORY_TYPE_IN_USE', blockers.map(row => row.slug))
    await tx.delete(catalogCategoryTypes).where(match)
    if (definition.defaultType === code) {
      const [row] = await tx.select().from(catalogCategoryDefinitions).where(eq(catalogCategoryDefinitions.code, category))
      const defaultType = Object.keys(definition.types).find(type => type !== code)
      await tx.update(catalogCategoryDefinitions).set({ policy: { ...row.policy, defaultType } }).where(eq(catalogCategoryDefinitions.code, category))
    }
    return { ok: true }
  })
}

export async function writeAttribute(actor: Actor, code: string, change: AttributeDefinition | null | ((current: AttributeDefinition) => AttributeDefinition), create = false) {
  requireCatalogOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [previous] = await tx.select().from(catalogAttributeDefinitions).where(eq(catalogAttributeDefinitions.code, code))
    if (create && previous) throw new CatalogError(409, 'ATTRIBUTE_EXISTS')
    if (!create && !previous) throw new CatalogError(404, 'ATTRIBUTE_NOT_FOUND')
    let definition: AttributeDefinition | null
    if (typeof change === 'function') {
      if (!previous) throw new CatalogError(404, 'ATTRIBUTE_NOT_FOUND')
      const { label, kind, choices, unit } = previous
      definition = change({ label, kind, choices: choices ?? undefined, unit: unit ?? undefined })
    } else definition = change
    const assigned = await tx.select().from(catalogCategoryAttributes).where(eq(catalogCategoryAttributes.attribute, code))
    if (code === 'flavor' && (!definition || definition.kind !== 'single' || !Object.hasOwn(definition.choices ?? {}, 'unflavored'))) {
      throw new CatalogError(409, 'ATTRIBUTE_KIND_IN_USE')
    }
    if (!definition) {
      if (assigned.length) throw new CatalogError(409, 'ATTRIBUTE_IN_USE', assigned.map(row => row.category))
      await tx.delete(catalogAttributeDefinitions).where(eq(catalogAttributeDefinitions.code, code))
      return { ok: true }
    }
    if (previous && previous.kind !== definition.kind && assigned.length) throw new CatalogError(409, 'ATTRIBUTE_KIND_IN_USE')
    const products = await tx.select().from(catalogProducts).where(sql`${catalogProducts.payload}->'attributes' ? ${code}`)
    const variants = await tx.select({ slug: catalogProducts.slug, value: catalogVariants.payload }).from(catalogVariants)
      .innerJoin(catalogProducts, eq(catalogProducts.id, catalogVariants.productId))
      .where(sql`${catalogVariants.payload}->'options' ? ${code} OR (${code} = 'flavor' AND ${catalogVariants.payload}->>'flavor' IS NOT NULL)`)
    const blockers = [
      ...products.filter(row => !validAttribute(code, row.payload.attributes[code], definition)).map(row => row.slug),
      ...variants.filter(row => {
        const values = [row.value.options?.[code], code === 'flavor' ? row.value.flavor : undefined]
        return values.some(value => value !== undefined && !validAttribute(code, value, definition))
      }).map(row => row.slug),
    ]
    if (blockers.length) throw new CatalogError(409, 'ATTRIBUTE_VALUES_IN_USE', [...new Set(blockers)])
    const values = { ...definition, choices: definition.choices ?? null, unit: definition.unit ?? null }
    await tx.insert(catalogAttributeDefinitions).values({ code, ...values })
      .onConflictDoUpdate({ target: catalogAttributeDefinitions.code, set: values })
    return { code, ...definition }
  })
}

export async function writeAttributeValue(actor: Actor, attribute: string, code: string, label: Copy | null, create = false) {
  return writeAttribute(actor, attribute, current => {
    if (current.kind !== 'single' && current.kind !== 'multiple') throw new CatalogError(422, 'ATTRIBUTE_CHOICES_UNAVAILABLE')
    const choices = { ...current.choices }
    const exists = Object.hasOwn(choices, code)
    if (create && exists) throw new CatalogError(409, 'ATTRIBUTE_VALUE_EXISTS')
    if (!create && !exists) throw new CatalogError(404, 'ATTRIBUTE_VALUE_NOT_FOUND')
    if (label) choices[code] = label
    else {
      if (Object.keys(choices).length === 1) throw new CatalogError(409, 'ATTRIBUTE_VALUE_REQUIRED')
      delete choices[code]
    }
    return { ...current, choices }
  })
}

export async function writeAssignments(actor: Actor, category: string, requested: AttributeAssignment[] | string[] | ((current: AttributeAssignment[]) => AttributeAssignment[]), legacy = false) {
  requireCatalogOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const context = await catalogContext(tx)
    if (!Object.hasOwn(context.categories, category)) throw new CatalogError(404, 'CATEGORY_NOT_FOUND')
    const definition = context.categories[category]
    const existing = definition.assignments ?? []
    const assignments = typeof requested === 'function' ? requested(existing) : legacy
      ? [...existing.filter(row => row.required || row.scope === 'variant'),
          ...(requested as string[]).map((attribute, sortOrder) => ({ attribute, scope: 'product' as const, required: false, sortOrder }))]
      : requested as AttributeAssignment[]
    const keys = assignments.map(row => row.scope + ':' + row.attribute)
    if (keys.length !== new Set(keys).size || assignments.some(row => !Object.hasOwn(context.attributes, row.attribute))) {
      throw new CatalogError(422, 'INVALID_ATTRIBUTE_ASSIGNMENTS')
    }
    const products = await productsIn(tx, category)
    const blockers: string[] = []
    for (const product of products) {
      const variants = await tx.select().from(catalogVariants).where(eq(catalogVariants.productId, product.id))
      const invalid = (scope: AttributeAssignment['scope'], values: Record<string, unknown>, active: boolean) =>
        Object.keys(values).some(code => !keys.includes(scope + ':' + code)) ||
        (active && assignments.some(row => row.scope === scope && row.required && !Object.hasOwn(values, row.attribute)))
      if (invalid('product', product.payload.attributes, product.payload.active) ||
          variants.some(row => invalid('variant', row.payload.options ?? {}, product.payload.active && row.payload.active))) blockers.push(product.slug)
    }
    if (blockers.length) throw new CatalogError(409, 'ATTRIBUTES_IN_USE', blockers)
    await tx.delete(catalogCategoryAttributes).where(eq(catalogCategoryAttributes.category, category))
    if (assignments.length) await tx.insert(catalogCategoryAttributes).values(assignments.map(row => ({ category, ...row })))
    return assignments
  })
}

export async function writeAssignment(actor: Actor, category: string, key: Pick<AttributeAssignment, 'attribute' | 'scope'>,
  fields: Pick<AttributeAssignment, 'required' | 'sortOrder'> | null, create = false) {
  return writeAssignments(actor, category, rows => {
    const index = rows.findIndex(row => row.attribute === key.attribute && row.scope === key.scope)
    if (create && index >= 0) throw new CatalogError(409, 'ASSIGNMENT_EXISTS')
    if (!create && index < 0) throw new CatalogError(404, 'ASSIGNMENT_NOT_FOUND')
    const next = rows.filter((_, order) => order !== index)
    return fields ? [...next, { ...key, ...fields }] : next
  })
}
