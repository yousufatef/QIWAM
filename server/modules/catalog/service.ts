import { eq, inArray, sql } from 'drizzle-orm'
import { demoBrandSlug, demoImagePath, demoSkuPrefix, loopbackDemoEnabled, neonDemoBrand, neonDemoEnabled, neonDemoSkuPrefix, neonFixture } from '../../../config/demo'
import { attributeValueLabel, validateProduct, wellness } from '../../../lib/catalog/rules'
import { publicationReadiness } from '../../../lib/catalog/readiness'
import type { Actor, Product, PublicProduct, Variant, Verification } from '../../../lib/catalog/types'
import { database } from '../../db'
import { catalogBrands, catalogProducts, catalogVariants, catalogVerificationHistory, catalogVerifications } from '../../db/schema'
import { commerceOrderItems } from '../../db/commerce-schema'
import { CatalogError } from '../../shared/errors'
import { attachManagedMedia, markRemovedMediaForDeletion } from '../media/references'
import { lockCatalog, type Transaction } from './lock'
import { isCurrentApproval, productFingerprint, reviewVersion } from './verification'
import { currentVitaminCReview, vitaminCFingerprint } from './vitamin-c'
import { catalogContext, removeTaxonomy, slugRecords, taxonomy, writeAssignments } from './definitions'
export { taxonomy, saveTaxonomy } from './definitions'

type Db = ReturnType<typeof database>
type Reader = Db | Transaction

export type EditRecord = { product: Product; version: number }
export type VariantHistory = Record<string, { orders: number; approvals: number }>

export async function adminVariantHistory(ids: string[]): Promise<VariantHistory> {
  if (!ids.length) return {}
  const results = await database().execute<{ variant_id: string; orders: number; approvals: number }>(sql`
    select variant_id, sum(orders)::integer as orders, sum(approvals)::integer as approvals
    from (
      select ${commerceOrderItems.variantId} as variant_id, count(distinct ${commerceOrderItems.orderId}) as orders, 0 as approvals
      from ${commerceOrderItems} where ${inArray(commerceOrderItems.variantId, ids)} group by 1
      union all
      select ${catalogVerifications.variantId}, 0, 1 from ${catalogVerifications} where ${inArray(catalogVerifications.variantId, ids)}
      union all
      select ${catalogVerificationHistory.variantId}, 0, count(*) from ${catalogVerificationHistory} where ${inArray(catalogVerificationHistory.variantId, ids)} group by 1
    ) history group by variant_id
  `)
  return Object.fromEntries(results.rows.map(row => [row.variant_id, { orders: row.orders, approvals: row.approvals }]))
}

function owner(actor: Actor) {
  if (actor.role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
}

async function records(reader: Reader, slug?: string, variantIds?: string[]): Promise<EditRecord[]> {
  const selected = variantIds ? await reader.select().from(catalogVariants).where(inArray(catalogVariants.id, variantIds)) : undefined
  if (selected && !selected.length) return []
  const products = await reader.select().from(catalogProducts).where(selected
    ? inArray(catalogProducts.id, [...new Set(selected.map(variant => variant.productId))])
    : slug ? eq(catalogProducts.slug, slug) : undefined)
  if (!products.length) return []
  const variants = selected ?? await reader.select().from(catalogVariants).where(inArray(catalogVariants.productId, products.map(product => product.id)))
  return products.map(row => {
    const { plannedVariants: _archivedPlans, ...payload } = row.payload as Product & { plannedVariants?: unknown }
    void _archivedPlans
    return {
      version: row.version,
      product: {
        ...payload, id: row.id, slug: row.slug, category: row.category, brand: row.brand ?? undefined,
        variants: variants.filter(variant => variant.productId === row.id).map(({ id, sku, payload }) => {
          const legacy = payload as Variant & { launchSlot?: string; vitaminCSource?: Variant['vitaminCEvidence']; legacyVitaminCArchived?: true }
          const { launchSlot: _archivedSlot, vitaminCSource, legacyVitaminCArchived, ...clean } = legacy
          void _archivedSlot
          return { ...clean, vitaminCEvidence: clean.vitaminCEvidence ?? (legacyVitaminCArchived ? undefined : vitaminCSource), id, sku }
        }),
      },
    }
  })
}

async function verifyRecords(reader: Reader, variantIds: string[]) {
  const rows = variantIds.length ? await reader.select().from(catalogVerifications).where(inArray(catalogVerifications.variantId, variantIds)) : []
  return new Map(rows.map(row => [row.variantId, row.record]))
}

export type VerificationSummary = Record<string, { status: Verification['status']; current: boolean }>

export async function adminVerificationSummary(entries: EditRecord[]): Promise<VerificationSummary> {
  const reviews = await verifyRecords(database(), entries.flatMap(({ product }) => product.variants.map(variant => variant.id)))
  const summary: VerificationSummary = {}
  for (const { product } of entries) for (const variant of product.variants) {
    const record = reviews.get(variant.id)
    if (record) summary[variant.id] = { status: record.status, current: isCurrentApproval(product, variant, record) }
  }
  return summary
}

const taxonomyKey = ({ kind, code }: { kind: string; code: string }) => kind + ':' + code

export async function deactivateTaxonomy(actor: Actor, kind: 'category' | 'department', code: string) {
  return removeTaxonomy(actor, kind, code, true)
}

export async function publicCatalog(slug?: string): Promise<PublicProduct[]> {
  if (!process.env.DATABASE_URL) return []
  return database().transaction(tx => eligibleCatalog(tx, { slug }), { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

export async function storefrontCatalog(slug?: string): Promise<PublicProduct[]> {
  if (!loopbackDemoEnabled()) return publicCatalog(slug)
  return database().transaction(async tx => {
    const context = await catalogContext(tx)
    const eligible = await eligibleCatalog(tx, { slug })
    const active = new Set((await taxonomy(tx)).filter(record => record.active).map(taxonomyKey))
    if (!active.has('department:health-wellness')) return eligible
    const previews = (await records(tx, slug)).flatMap(({ product }) => {
      if (product.active || product.brand !== demoBrandSlug || !wellness(product, context) ||
          !active.has('category:' + product.category)) return []
      const { variants, ...display } = product
      const samplePacks = variants.filter(variant => !variant.active && variant.stock === 0 && variant.sku.startsWith(demoSkuPrefix))
        .map(({ id, sku, pack, price, images, sortOrder }) => ({ id, sku, pack, price, images, sortOrder, active: false, stock: 0 }))
      return samplePacks.length ? [{ ...display, department: 'health-wellness', previewOnly: true, variants: samplePacks }] : []
    })
    return [...eligible, ...previews]
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

export async function eligibleCatalog(tx: Transaction, { slug, variantIds }: { slug?: string; variantIds?: string[] }): Promise<PublicProduct[]> {
  const context = await catalogContext(tx)
  const slugs = await slugRecords(tx)
  const tree = await taxonomy(tx, slugs)
  const brands = await tx.select().from(catalogBrands)
  const active = new Set(tree.filter(record => record.active).map(taxonomyKey))
  const localDemo = loopbackDemoEnabled()
  const neonDemo = neonDemoEnabled()
  const list = (await records(tx, slug, variantIds)).filter(({ product }) => {
    if (product.demoFixture || neonDemoBrand(product.brand)) {
      if (!neonDemo || product.demoFixture !== neonFixture || !neonDemoBrand(product.brand)) return false
    }
    return product.active && (localDemo || product.brand !== demoBrandSlug) &&
      active.has('category:' + product.category) && active.has('department:' + context.categories[product.category]?.department)
  })
    const eligibility = await verifyRecords(tx, list.filter(({ product }) => wellness(product, context)).flatMap(({ product }) => product.variants.map(variant => variant.id)))
    return list.flatMap(({ product }) => {
      const definition = context.categories[product.category]
      const variants = product.variants.filter(variant =>
        variant.active && (!(variant.demoFixture || variant.sku.startsWith(neonDemoSkuPrefix)) ||
          (neonDemo && product.demoFixture === neonFixture && variant.demoFixture === neonFixture)) &&
          (!wellness(product, context) || isCurrentApproval(product, variant, eligibility.get(variant.id))),
      )
      const visible = variants.map(variant => {
        const { vitaminCEvidence, vitaminCReview: _, ...publicVariant } = variant
        void _
        const verifiedVitaminC = vitaminCEvidence && currentVitaminCReview(product, variant) ? {
          form: { en: vitaminCEvidence.form.en.trim(), ar: vitaminCEvidence.form.ar.trim() },
          concentration: vitaminCEvidence.concentration,
        } : undefined
        const optionLabels = definition.assignments?.filter(row => row.scope === 'variant' && Object.hasOwn(variant.options ?? {}, row.attribute))
          .map(row => attributeValueLabel(variant.options![row.attribute], context.attributes[row.attribute]))
        const flavorLabel = variant.flavor ? context.attributes.flavor?.choices?.[variant.flavor] : undefined
        return { ...publicVariant, verifiedVitaminC, optionLabels, flavorLabel }
      })
      const brand = brands.find(row => row.slug === product.brand && row.active)
      const publicProduct = {
        ...product, brand: brand?.slug, variants: visible, department: definition.department,
        categorySlug: tree.find(row => row.kind === 'category' && row.code === product.category)?.slug,
        departmentSlug: tree.find(row => row.kind === 'department' && row.code === definition.department)?.slug,
        brandSlug: slugs.find(row => row.kind === 'brand' && row.code === brand?.slug && row.canonical)?.slug ?? brand?.slug,
        categoryLabel: definition.label, typeLabel: definition.types[product.type],
        attributeDefinitions: Object.fromEntries((definition.assignments ?? []).map(row => [row.attribute, context.attributes[row.attribute]])),
      }
      delete publicProduct.wellnessRequired
      if (product.type === 'vitamin-c') {
        publicProduct.attributes = { ...product.attributes }
        delete publicProduct.attributes.concentration
      }
      return visible.length ? [publicProduct] : []
    })
}

export async function listBrands() {
  if (!process.env.DATABASE_URL) return []
  const [brands, slugs] = await Promise.all([database().select().from(catalogBrands).orderBy(catalogBrands.slug), slugRecords()])
  return brands.filter(brand => neonDemoEnabled() || !neonDemoBrand(brand.slug)).map(brand => ({
    ...brand, publicSlug: slugs.find(row => row.kind === 'brand' && row.code === brand.slug && row.canonical)?.slug ?? brand.slug,
  }))
}

export async function listPublicBrands(catalog: Promise<PublicProduct[]> = publicCatalog()) {
  const [brands, products] = await Promise.all([listBrands(), catalog])
  const visible = new Set(products.filter(product => product.active && !product.previewOnly &&
    product.variants.some(variant => variant.active)).map(product => product.brand))
  return brands.filter(brand => brand.active && visible.has(brand.slug))
}

export async function deleteBrand(slug: string, actor: Actor) {
  owner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [brand] = await tx.select().from(catalogBrands)
      .where(eq(catalogBrands.slug, slug))
    if (!brand) throw new CatalogError(404, 'BRAND_NOT_FOUND')
    const [product] = await tx.select({ id: catalogProducts.id }).from(catalogProducts)
      .where(eq(catalogProducts.brand, slug)).limit(1)
    if (product) throw new CatalogError(409, 'BRAND_IN_USE')
    await tx.delete(catalogBrands).where(eq(catalogBrands.slug, slug))
    await markRemovedMediaForDeletion(tx, brand.logoImage ? [brand.logoImage] : brand.logo ? [{ url: brand.logo, alt: brand.name }] : [])
    return { ok: true }
  })
}

export async function adminCatalog() {
  return records(database())
}

export async function deleteProduct(slug: string, actor: Actor) {
  owner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [product] = await tx.select().from(catalogProducts).where(eq(catalogProducts.slug, slug)).for('update')
    if (!product) throw new CatalogError(404, 'PRODUCT_NOT_FOUND')
    if (product.payload.demoFixture) throw new CatalogError(422, 'DEMO_CATALOG_FIXTURE_READ_ONLY')
    const variants = await tx.select().from(catalogVariants).where(eq(catalogVariants.productId, product.id)).for('update')
    if (variants.some(row => row.payload.vitaminCReview)) throw new CatalogError(409, 'PRODUCT_IN_USE')
    const variantIds = variants.map(variant => variant.id)
    if (variantIds.length) {
      const [orderItem] = await tx.select({ id: commerceOrderItems.id }).from(commerceOrderItems)
        .where(inArray(commerceOrderItems.variantId, variantIds)).limit(1)
      if (orderItem || await hasVerificationHistory(tx, variantIds)) throw new CatalogError(409, 'PRODUCT_IN_USE')
      await tx.delete(catalogVariants).where(inArray(catalogVariants.id, variantIds))
    }
    const images = [
      ...product.payload.images,
      ...variants.flatMap(variant => variant.payload.images),
    ]
    await tx.delete(catalogProducts).where(eq(catalogProducts.id, product.id))
    await markRemovedMediaForDeletion(tx, images)
    return { ok: true }
  })
}

export async function adminProduct(slug: string) {
  return database().transaction(async tx => {
    const [result] = await records(tx, slug)
    if (!result) throw new CatalogError(404, 'PRODUCT_NOT_FOUND')
    const verifications = await verifyRecords(tx, result.product.variants.map(variant => variant.id))
    return {
      ...result,
      product: { ...result.product, variants: result.product.variants.map(variant => ({
        ...variant, vitaminCReview: currentVitaminCReview(result.product, variant),
      })) },
      verification: result.product.variants.flatMap(variant => {
        const record = verifications.get(variant.id)
        return record ? [{ ...record, current: isCurrentApproval(result.product, variant, record), reviewVersion: reviewVersion(record) }] : []
      }),
    }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

export async function reviewVitaminC(slug: string, variantId: string, version: number, approved: boolean, actor: Actor) {
  owner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [saved] = await records(tx, slug)
    const variant = saved?.product.variants.find(item => item.id === variantId)
    if (!saved || !variant || saved.product.type !== 'vitamin-c' || saved.product.category !== 'face-serums') {
      throw new CatalogError(404, 'VITAMIN_C_SKU_NOT_FOUND')
    }
    if (saved.version !== version) throw new CatalogError(409, 'CATALOG_VERSION_CONFLICT')
    let review: Variant['vitaminCReview']
    if (approved) {
      const fingerprint = vitaminCFingerprint(saved.product, variant)
      if (!fingerprint) throw new CatalogError(422, 'VITAMIN_C_EVIDENCE_INCOMPLETE_OR_CONFLICTING')
      review = { fingerprint, approvedBy: actor.id, approvedAt: new Date().toISOString() }
    }
    const [stored] = await tx.select().from(catalogVariants).where(eq(catalogVariants.id, variantId))
    await tx.update(catalogVariants).set({ payload: { ...stored.payload, vitaminCReview: review } }).where(eq(catalogVariants.id, variantId))
    await tx.update(catalogProducts).set({ version: version + 1 }).where(eq(catalogProducts.id, saved.product.id))
    return { version: version + 1, review }
  })
}

export async function categoryAssignments() {
  const { categories } = await catalogContext()
  return Object.fromEntries(Object.entries(categories).map(([code, definition]) => [code, definition.optional]))
}

export async function saveAssignments(actor: Actor, code: string, optionalAttributes: string[]) {
  return (await writeAssignments(actor, code, optionalAttributes, true)).filter(row => row.scope === 'product' && !row.required).map(row => row.attribute)
}

export async function clearAssignments(actor: Actor, code: string) {
  return saveAssignments(actor, code, [])
}

async function hasVerificationHistory(tx: Transaction, variantIds: string[]) {
  const current = await tx.select({ id: catalogVerifications.variantId }).from(catalogVerifications)
    .where(inArray(catalogVerifications.variantId, variantIds)).limit(1)
  if (current.length) return true
  const history = await tx.select({ id: catalogVerificationHistory.id }).from(catalogVerificationHistory)
    .where(inArray(catalogVerificationHistory.variantId, variantIds)).limit(1)
  return Boolean(history.length)
}

async function saveInTransaction(tx: Transaction, product: Product, version: number, actor: Actor, removeId?: string) {
  const context = await catalogContext(tx)
  const definition = Object.hasOwn(context.categories, product.category) ? context.categories[product.category] : undefined
  if (!definition) throw new CatalogError(422, 'CATEGORY_NOT_FOUND')
  const [existing] = await tx.select().from(catalogProducts).where(eq(catalogProducts.id, product.id))
  if (product.variants.length > 80) throw new CatalogError(422, 'TOO_MANY_VARIANTS')
  if ((existing?.version ?? 0) !== version) throw new CatalogError(409, 'CATALOG_VERSION_CONFLICT')
  if (existing && existing.slug !== product.slug) throw new CatalogError(422, 'PUBLISHED_IDENTITY_IS_STABLE')
  const active = product.active && product.status !== 'archived'
  const status = product.status === 'archived' ? 'archived' : active ? 'active' : existing?.payload.active || product.status === 'inactive' ? 'inactive' : 'draft'
  if (active !== Boolean(existing?.payload.active) || (status === 'archived') !== (existing?.payload.status === 'archived')) owner(actor)
  if (existing && product.category !== existing.category) owner(actor)
  if (existing?.payload.type === 'vitamin-c' && (product.type !== 'vitamin-c' || product.category !== 'face-serums')) {
    throw new CatalogError(409, 'PROTECTED_PRODUCT_CLASSIFICATION')
  }
  const previouslyRegulated = Boolean(existing?.payload.wellnessRequired || (existing && context.categories[existing.category]?.wellness))
  if (existing && product.category !== existing.category && definition.wellness && !previouslyRegulated && (active || product.variants.some(variant => variant.active))) {
    throw new CatalogError(409, 'UNPUBLISH_BEFORE_WELLNESS_MOVE')
  }
  product = { ...product, active, status, wellnessRequired: previouslyRegulated || definition.wellness || undefined,
    variants: product.variants.map(variant => ({ ...variant,
      active: status !== 'archived' && variant.active && variant.status !== 'archived',
      status: variant.status === 'archived' ? 'archived' : variant.active && status !== 'archived' ? 'active' : 'inactive',
    })),
  }
  const fixture = existing?.payload.demoFixture === neonFixture
  if (fixture && (!neonDemoEnabled() || product.brand !== existing.brand || product.category !== existing.category ||
    product.type !== existing.payload.type)) throw new CatalogError(422, 'DEMO_IDENTITY_IS_STABLE')
  if (!fixture) {
    const reservedImageDetails = (images: Product['images'], path: string) => images.flatMap((image, index) =>
      demoImagePath(image.url) ? [`${path}.${index}.url: Upload a product image or enter its HTTPS URL.`] : [])
    const reserved = [
      ...(neonDemoBrand(product.brand) ? ['product.brand: Choose a catalog brand or leave the brand empty.'] : []),
      ...reservedImageDetails(product.images, 'product.images'),
      ...product.variants.flatMap((variant, index) => reservedImageDetails(variant.images, `product.variants.${index}.images`)),
    ]
    if (reserved.length) throw new CatalogError(422, 'DEMO_MEDIA_RESERVED', reserved)
  }
  if (fixture) product = { ...product, demoFixture: neonFixture }
  if (product.brand) {
    const [brand] = await tx.select().from(catalogBrands).where(eq(catalogBrands.slug, product.brand))
    if (!brand || (!brand.active && existing?.brand !== product.brand)) throw new CatalogError(422, 'INVALID_BRAND')
  }
  const problems = validateProduct(product, definition.optional, product.active, context)
  if (problems.length) throw new CatalogError(422, 'INVALID_CATALOG_PRODUCT', problems)
  if (product.active && (!existing?.payload.active || existing.category !== product.category) && !fixture) {
    const brands = (await tx.select().from(catalogBrands)).filter(brand => brand.active || brand.slug === existing?.brand).map(brand => brand.slug)
    const checks = await verifyRecords(tx, product.variants.map(variant => variant.id))
    const readiness = publicationReadiness(product, definition.optional, brands,
      [...checks].map(([variantId, record]) => ({ variantId, current: isCurrentApproval(product, product.variants.find(variant => variant.id === variantId)!, record) })), context)
    const blockers = readiness.checks.filter(check => !check.ready).map(check => check.key)
    const activeTaxonomy = new Set((await taxonomy(tx)).filter(record => record.active).map(taxonomyKey))
    if (!activeTaxonomy.has('category:' + product.category) || !activeTaxonomy.has('department:' + definition.department)) {
      blockers.push('The category and department must both be active.')
    }
    if (blockers.length) throw new CatalogError(422, 'PUBLICATION_NOT_READY', blockers)
  }
  const storedVariants = existing ? await tx.select().from(catalogVariants).where(eq(catalogVariants.productId, product.id)) : []
  const removedActive = storedVariants.some(row => row.payload.active &&
    (row.id === removeId || product.variants.some(variant => variant.id === row.id && variant.status === 'archived')))
  if (product.active && removedActive && !product.variants.some(variant => variant.active && variant.price > 0 && (variant.stock === null || variant.stock > 0))) {
    throw new CatalogError(422, 'PUBLICATION_NOT_READY', ['Active SKU has positive price and available stock'])
  }
  const previousImages = [
    ...(existing?.payload.images ?? []),
    ...storedVariants.flatMap(row => row.payload.images),
  ]
  for (const variant of product.variants) {
    const stored = storedVariants.find(row => row.id === variant.id)
    if ((variant.status === 'archived') !== (stored?.payload.status === 'archived')) owner(actor)
    if (stored?.payload.demoFixture === neonFixture) {
      if (!fixture || variant.sku !== stored.sku) {
        throw new CatalogError(422, 'DEMO_IDENTITY_IS_STABLE')
      }
      variant.demoFixture = neonFixture
    } else if (fixture || variant.sku.startsWith(neonDemoSkuPrefix)) {
      throw new CatalogError(422, 'DEMO_VARIANTS_RESERVED')
    }
  }
  if (storedVariants.some(row => row.id !== removeId && !product.variants.some(variant => variant.id === row.id))) {
    throw new CatalogError(422, 'DEACTIVATE_VARIANTS_INSTEAD')
  }
  product = { ...product, variants: product.variants.map(variant => {
    const storedReview = storedVariants.find(row => row.id === variant.id)?.payload.vitaminCReview
    const saved = { ...variant, vitaminCReview: storedReview }
    return { ...saved, vitaminCReview: currentVitaminCReview(product, saved) }
  }) }
  const approvals = await verifyRecords(tx, product.variants.map(variant => variant.id))
  const invalidated: Verification[] = []
  for (const variant of product.variants) {
    const oldApproval = approvals.get(variant.id)
    if (oldApproval?.status === 'approved' && (!wellness(product, context) || productFingerprint(product, variant) !== oldApproval.fingerprint)) {
      invalidated.push({ ...oldApproval, status: 'pending', approvedBy: undefined, approvedAt: undefined })
    }
    if (wellness(product, context) && variant.active && !isCurrentApproval(product, variant, oldApproval)) {
      throw new CatalogError(422, 'SKU_REQUIRES_VERIFICATION', variant.sku)
    }
    if (product.active && variant.active && product.type === 'vitamin-c' &&
        (!variant.vitaminCReview || variant.vitaminCReview.fingerprint !== vitaminCFingerprint(product, variant))) {
      throw new CatalogError(422, 'VITAMIN_C_REQUIRES_REVIEW', variant.sku)
    }
  }
  const { id, slug, brand, category, variants, ...productPayload } = product
  const archivedPlans = (existing?.payload as Product & { plannedVariants?: unknown } | undefined)?.plannedVariants
  const payload = { ...productPayload, ...(archivedPlans === undefined ? {} : { plannedVariants: archivedPlans }) }
  payload.createdAt = existing?.payload.createdAt ?? new Date().toISOString()
  await tx.insert(catalogProducts).values({ id, slug, brand, category, payload, version: version + 1 }).onConflictDoUpdate({
    target: catalogProducts.id,
    set: { brand: brand ?? null, category, payload, version: version + 1 },
  })
  for (const variant of variants) {
    const { id: variantId, sku, ...variantPayload } = variant
    const [alias] = await tx.select().from(catalogVariants).where(eq(catalogVariants.id, variantId))
    if (alias && alias.productId !== id) throw new CatalogError(409, 'VARIANT_ALREADY_ASSIGNED')
    const legacy = alias?.payload as (Variant & { launchSlot?: string; vitaminCSource?: Variant['vitaminCEvidence'] }) | undefined
    const persistedVariant = { ...variantPayload,
      ...(legacy?.launchSlot === undefined ? {} : { launchSlot: legacy.launchSlot }),
      ...(legacy?.vitaminCSource === undefined ? {} : { vitaminCSource: legacy.vitaminCSource, legacyVitaminCArchived: true }),
    }
    await tx.insert(catalogVariants).values({ id: variantId, productId: id, sku, payload: persistedVariant }).onConflictDoUpdate({
      target: catalogVariants.id,
      set: { sku, payload: persistedVariant },
    })
  }
  if (removeId) await tx.delete(catalogVariants).where(eq(catalogVariants.id, removeId))
  const nextImages = [...product.images, ...product.variants.flatMap(variant => variant.images)]
  await attachManagedMedia(tx, nextImages)
  await markRemovedMediaForDeletion(tx, previousImages, nextImages)
  for (const record of invalidated) await writeVerification(tx, record, actor)
  return { product: { ...product, createdAt: payload.createdAt }, version: version + 1 }
}

export async function saveProduct(product: Product, version: number, actor: Actor) {
  return database().transaction(async tx => {
    await lockCatalog(tx)
    return saveInTransaction(tx, product, version, actor)
  })
}

export async function changeVariant(slug: string, id: string, version: number, actor: Actor,
  change: { create: Variant } | { update: Partial<Omit<Variant, 'id'>> } | { remove: true }) {
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [saved] = await records(tx, slug)
    if (!saved) throw new CatalogError(404, 'PRODUCT_NOT_FOUND')
    if (version !== saved.version) throw new CatalogError(409, 'CATALOG_VERSION_CONFLICT')
    const product = saved.product
    const variant = product.variants.find(row => row.id === id)
    if ('create' in change) {
      if (variant) throw new CatalogError(409, 'VARIANT_ALREADY_ASSIGNED')
      return saveInTransaction(tx, { ...product, variants: [...product.variants, change.create] }, version, actor)
    }
    if (!variant) throw new CatalogError(404, 'VARIANT_NOT_FOUND')
    if ('update' in change) {
      if (variant.status === 'archived' && change.update.active && change.update.status === undefined) change.update.status = 'active'
      const variants = product.variants.map(row => row.id === id ? { ...row, ...change.update, id } : row)
      return saveInTransaction(tx, { ...product, variants }, version, actor)
    }
    owner(actor)
    if (product.demoFixture) throw new CatalogError(422, 'DEMO_CATALOG_FIXTURE_READ_ONLY')
    const order = await tx.select({ id: commerceOrderItems.id }).from(commerceOrderItems).where(eq(commerceOrderItems.variantId, id)).limit(1)
    if (order.length || await hasVerificationHistory(tx, [id]) || variant.vitaminCReview) {
      throw new CatalogError(409, 'VARIANT_IN_USE')
    }
    return saveInTransaction(tx, { ...product, variants: product.variants.filter(row => row.id !== id) }, version, actor, id)
  })
}

class ImportPreview extends Error {
  constructor(public readonly items: Array<{ slug: string; version: number }>) { super('Import preview') }
}

export async function importCatalog(items: EditRecord[], dryRun: boolean, actor: Actor) {
  if (new Set(items.map(({ product }) => product.id)).size !== items.length ||
      new Set(items.map(({ product }) => product.slug)).size !== items.length) {
    throw new CatalogError(422, 'DUPLICATE_IMPORT_PRODUCT')
  }
  try {
    return await database().transaction(async tx => {
      await lockCatalog(tx)
      const saved = []
      for (const { product, version } of items) {
        const result = await saveInTransaction(tx, product, version, actor)
        saved.push({ slug: result.product.slug, version: result.version })
      }
      if (dryRun) throw new ImportPreview(saved)
      return { items: saved, dryRun: false }
    })
  } catch (error) {
    if (error instanceof ImportPreview) return { items: error.items, dryRun: true }
    throw error
  }
}

async function exactVariant(tx: Transaction, id: string) {
  const [row] = await tx.select({ slug: catalogProducts.slug }).from(catalogVariants)
    .innerJoin(catalogProducts, eq(catalogProducts.id, catalogVariants.productId))
    .where(eq(catalogVariants.id, id))
  if (!row) throw new CatalogError(404, 'VARIANT_NOT_FOUND')
  const [{ product }] = await records(tx, row.slug)
  const variant = product.variants.find(item => item.id === id)
  if (!variant || !wellness(product, await catalogContext(tx))) throw new CatalogError(422, 'WELLNESS_SKU_REQUIRED')
  if (product.demoFixture || variant.demoFixture) throw new CatalogError(422, 'DEMO_REGULATORY_FIXTURE_READ_ONLY')
  return { product, variant }
}

async function writeVerification(tx: Transaction, record: Verification, actor: Actor) {
  await tx.insert(catalogVerifications).values({ variantId: record.variantId, record }).onConflictDoUpdate({
    target: catalogVerifications.variantId, set: { record },
  })
  await tx.insert(catalogVerificationHistory).values({ variantId: record.variantId, actorId: actor.id, record })
}

type Evidence = Omit<Verification, 'variantId' | 'status' | 'fingerprint' | 'approvedBy' | 'approvedAt'>

export async function submitEvidence(id: string, evidence: Evidence, actor: Actor) {
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const { product, variant } = await exactVariant(tx, id)
    const record: Verification = { ...evidence, variantId: id, status: 'pending', fingerprint: productFingerprint(product, variant) }
    await writeVerification(tx, record, actor)
    return { ...record, reviewVersion: reviewVersion(record) }
  })
}

export async function reviewEvidence(id: string, review: { outcome: 'approved' | 'rejected'; fingerprint: string; reviewVersion: string }, actor: Actor) {
  owner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const { product, variant } = await exactVariant(tx, id)
    const current = (await verifyRecords(tx, [id])).get(id)
    if (!current || current.fingerprint !== review.fingerprint || current.fingerprint !== productFingerprint(product, variant) ||
      reviewVersion(current) !== review.reviewVersion) throw new CatalogError(409, 'VERIFICATION_CHANGED')
    const record: Verification = {
      ...current, status: review.outcome, approvedBy: review.outcome === 'approved' ? actor.id : undefined,
      approvedAt: review.outcome === 'approved' ? new Date().toISOString() : undefined,
    }
    if (review.outcome === 'approved') {
      if (!isCurrentApproval(product, variant, record)) throw new CatalogError(422, 'VERIFICATION_EXPIRED')
      const context = await catalogContext(tx)
      const problems = validateProduct({ ...product, variants: [{ ...variant, active: true }] }, context.categories[product.category].optional, true, context)
      if (problems.length) throw new CatalogError(422, 'INVALID_CATALOG_PRODUCT', problems)
    }
    await writeVerification(tx, record, actor)
    return { ...record, reviewVersion: reviewVersion(record) }
  })
}
