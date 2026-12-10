import { eq, inArray } from 'drizzle-orm'
import { categories, defaultTaxonomy } from '../../../config/catalog'
import { demoBrandSlug, demoImagePath, demoSkuPrefix, loopbackDemoEnabled, neonDemoBrand, neonDemoEnabled, neonDemoSkuPrefix, neonFixture } from '../../../config/demo'
import { validateProduct, wellness } from '../../../lib/catalog/rules'
import { publicationReadiness } from '../../../lib/catalog/readiness'
import type { Actor, Product, PublicProduct, TaxonomyRecord, Variant, Verification } from '../../../lib/catalog/types'
import { database } from '../../db'
import { catalogBrands, catalogCategories, catalogProducts, catalogTaxonomy, catalogVariants, catalogVerificationHistory, catalogVerifications } from '../../db/schema'
import { commerceOrderItems } from '../../db/commerce-schema'
import { CatalogError } from '../../shared/errors'
import { attachManagedMedia, markRemovedMediaForDeletion } from '../media/references'
import { lockCatalog, type Transaction } from './lock'
import { isCurrentApproval, productFingerprint, reviewVersion } from './verification'
import { currentVitaminCReview, vitaminCFingerprint } from './vitamin-c'

type Db = ReturnType<typeof database>
type Reader = Db | Transaction

export type EditRecord = { product: Product; version: number }

function owner(actor: Actor) {
  if (actor.role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
}

function categoryDefinition(code: string) {
  if (!Object.hasOwn(categories, code)) throw new CatalogError(404, 'CATEGORY_NOT_FOUND')
  return categories[code]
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
          const legacy = payload as Variant & { launchSlot?: string; vitaminCSource?: Variant['vitaminCEvidence'] }
          const { launchSlot: _archivedSlot, vitaminCSource, ...clean } = legacy
          void _archivedSlot
          return { ...clean, vitaminCEvidence: clean.vitaminCEvidence ?? vitaminCSource, id, sku }
        }),
      },
    }
  })
}

async function verifyRecords(reader: Reader, variantIds: string[]) {
  const rows = variantIds.length ? await reader.select().from(catalogVerifications).where(inArray(catalogVerifications.variantId, variantIds)) : []
  return new Map(rows.map(row => [row.variantId, row.record]))
}

async function assigned(reader: Reader, code: string) {
  const [row] = await reader.select().from(catalogCategories).where(eq(catalogCategories.code, code))
  return row?.optionalAttributes ?? categoryDefinition(code).optional
}

const taxonomyKey = ({ kind, code }: Pick<TaxonomyRecord, 'kind' | 'code'>) => kind + ':' + code

export async function taxonomy(reader?: Reader): Promise<TaxonomyRecord[]> {
  if (!reader && !process.env.DATABASE_URL) return defaultTaxonomy()
  const rows = await (reader ?? database()).select().from(catalogTaxonomy)
  const overrides = new Map(rows.map(row => [row.key, row.payload]))
  return defaultTaxonomy().map(record => overrides.get(taxonomyKey(record)) ?? record)
    .sort((left, right) => left.sortOrder - right.sortOrder || left.code.localeCompare(right.code))
}

export async function saveTaxonomy(record: TaxonomyRecord) {
  const key = taxonomyKey(record)
  if (!defaultTaxonomy().some(item => taxonomyKey(item) === key)) throw new CatalogError(404, 'TAXONOMY_NOT_FOUND')
  await database().transaction(async tx => {
    await lockCatalog(tx)
    await saveTaxonomyRecord(tx, record)
  })
  return record
}

async function saveTaxonomyRecord(tx: Transaction, record: TaxonomyRecord) {
  const key = taxonomyKey(record)
  const [current] = await tx.select().from(catalogTaxonomy).where(eq(catalogTaxonomy.key, key))
  await tx.insert(catalogTaxonomy).values({ key, kind: record.kind, payload: record }).onConflictDoUpdate({
    target: catalogTaxonomy.key, set: { payload: record },
  })
  const previousImages = current?.payload.image ? [current.payload.image] : []
  const newImages = record.image ? [record.image] : []
  await attachManagedMedia(tx, newImages)
  await markRemovedMediaForDeletion(tx, previousImages, newImages)
}

export async function deactivateTaxonomy(actor: Actor, kind: TaxonomyRecord['kind'], code: string) {
  owner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const record = (await taxonomy(tx)).find(item => item.kind === kind && item.code === code)
    if (!record) throw new CatalogError(404, 'TAXONOMY_NOT_FOUND')
    if (!record.active) return record
    const inactive = { ...record, active: false }
    await saveTaxonomyRecord(tx, inactive)
    return inactive
  })
}

export async function publicCatalog(slug?: string): Promise<PublicProduct[]> {
  if (!process.env.DATABASE_URL) return []
  return database().transaction(tx => eligibleCatalog(tx, { slug }), { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

export async function storefrontCatalog(slug?: string): Promise<PublicProduct[]> {
  if (!loopbackDemoEnabled()) return publicCatalog(slug)
  return database().transaction(async tx => {
    const eligible = await eligibleCatalog(tx, { slug })
    const active = new Set((await taxonomy(tx)).filter(record => record.active).map(taxonomyKey))
    if (!active.has('department:health-wellness')) return eligible
    const previews = (await records(tx, slug)).flatMap(({ product }) => {
      if (product.active || product.brand !== demoBrandSlug || !wellness(product) ||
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
    const active = new Set((await taxonomy(tx)).filter(record => record.active).map(taxonomyKey))
  const localDemo = loopbackDemoEnabled()
  const neonDemo = neonDemoEnabled()
  const list = (await records(tx, slug, variantIds)).filter(({ product }) => {
    if (product.demoFixture || neonDemoBrand(product.brand)) {
      if (!neonDemo || product.demoFixture !== neonFixture || !neonDemoBrand(product.brand)) return false
    }
    return product.active && (localDemo || product.brand !== demoBrandSlug) &&
      active.has('category:' + product.category) && active.has('department:' + categories[product.category]?.department)
  })
    const eligibility = await verifyRecords(tx, list.filter(({ product }) => wellness(product)).flatMap(({ product }) => product.variants.map(variant => variant.id)))
    return list.flatMap(({ product }) => {
      const variants = product.variants.filter(variant =>
        variant.active && (!(variant.demoFixture || variant.sku.startsWith(neonDemoSkuPrefix)) ||
          (neonDemo && product.demoFixture === neonFixture && variant.demoFixture === neonFixture)) &&
          (!wellness(product) || isCurrentApproval(product, variant, eligibility.get(variant.id))),
      )
      const visible = variants.map(variant => {
        const { vitaminCEvidence, vitaminCReview: _, ...publicVariant } = variant
        void _
        const verifiedVitaminC = vitaminCEvidence && currentVitaminCReview(product, variant) ? {
          form: { en: vitaminCEvidence.form.en.trim(), ar: vitaminCEvidence.form.ar.trim() },
          concentration: vitaminCEvidence.concentration,
        } : undefined
        return { ...publicVariant, verifiedVitaminC }
      })
      const publicProduct = { ...product, variants: visible, department: categories[product.category].department }
      if (product.type === 'vitamin-c') {
        publicProduct.attributes = { ...product.attributes }
        delete publicProduct.attributes.concentration
      }
      return visible.length ? [publicProduct] : []
    })
}

export async function listBrands() {
  if (!process.env.DATABASE_URL) return []
  const brands = await database().select().from(catalogBrands).orderBy(catalogBrands.slug)
  return neonDemoEnabled() ? brands : brands.filter(brand => !neonDemoBrand(brand.slug))
}

export async function listPublicBrands(catalog: Promise<PublicProduct[]> = publicCatalog()) {
  const [brands, products] = await Promise.all([listBrands(), catalog])
  const visible = new Set(products.filter(product => product.active && !product.previewOnly &&
    product.variants.some(variant => variant.active)).map(product => product.brand))
  return brands.filter(brand => visible.has(brand.slug))
}

export async function saveBrand(value: typeof catalogBrands.$inferInsert) {
  return database().insert(catalogBrands).values(value).onConflictDoUpdate({
    target: catalogBrands.slug,
    set: { name: value.name, country: value.country ?? null, description: value.description ?? null, logo: value.logo ?? null },
  }).returning()
}

export async function deleteBrand(slug: string, actor: Actor) {
  owner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [brand] = await tx.select({ slug: catalogBrands.slug }).from(catalogBrands)
      .where(eq(catalogBrands.slug, slug))
    if (!brand) throw new CatalogError(404, 'BRAND_NOT_FOUND')
    const [product] = await tx.select({ id: catalogProducts.id }).from(catalogProducts)
      .where(eq(catalogProducts.brand, slug)).limit(1)
    if (product) throw new CatalogError(409, 'BRAND_IN_USE')
    await tx.delete(catalogBrands).where(eq(catalogBrands.slug, slug))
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
    const variantIds = variants.map(variant => variant.id)
    if (variantIds.length) {
      const [orderItem] = await tx.select({ id: commerceOrderItems.id }).from(commerceOrderItems)
        .where(inArray(commerceOrderItems.variantId, variantIds)).limit(1)
      if (orderItem) throw new CatalogError(409, 'PRODUCT_IN_USE')
      await tx.delete(catalogVerifications).where(inArray(catalogVerifications.variantId, variantIds))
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
    const { id, sku, ...payload } = variant
    void sku
    await tx.update(catalogVariants).set({ payload: { ...payload, vitaminCReview: review } }).where(eq(catalogVariants.id, id))
    await tx.update(catalogProducts).set({ version: version + 1 }).where(eq(catalogProducts.id, saved.product.id))
    return { version: version + 1, review }
  })
}

export async function categoryAssignments() {
  const assignedRows = await database().select().from(catalogCategories)
  return Object.fromEntries(Object.entries(categories).map(([code, definition]) =>
    [code, assignedRows.find(row => row.code === code)?.optionalAttributes ?? definition.optional],
  ))
}

export async function saveAssignments(actor: Actor, code: string, optionalAttributes: string[]) {
  owner(actor)
  const definition = categoryDefinition(code)
  if (new Set(optionalAttributes).size !== optionalAttributes.length ||
      optionalAttributes.some(attribute => !definition.optional.includes(attribute))) {
    throw new CatalogError(422, 'INVALID_ATTRIBUTE_ASSIGNMENTS')
  }
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const conflicts = (await records(tx)).filter(({ product }) => product.category === code &&
      Object.keys(product.attributes).some(attribute => !definition.required.includes(attribute) && !optionalAttributes.includes(attribute)))
    if (conflicts.length) throw new CatalogError(409, 'ATTRIBUTES_IN_USE', conflicts.map(({ product }) => product.slug))
    await tx.insert(catalogCategories).values({ code, optionalAttributes }).onConflictDoUpdate({
      target: catalogCategories.code, set: { optionalAttributes },
    })
    return optionalAttributes
  })
}

export async function clearAssignments(actor: Actor, code: string) {
  return saveAssignments(actor, code, [])
}

async function saveInTransaction(tx: Transaction, product: Product, version: number, actor: Actor) {
  const definition = categoryDefinition(product.category)
  const [existing] = await tx.select().from(catalogProducts).where(eq(catalogProducts.id, product.id))
  if ((existing?.version ?? 0) !== version) throw new CatalogError(409, 'CATALOG_VERSION_CONFLICT')
  if (existing && existing.slug !== product.slug) throw new CatalogError(422, 'PUBLISHED_IDENTITY_IS_STABLE')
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
    if (!brand) throw new CatalogError(422, 'INVALID_BRAND')
  }
  const problems = validateProduct(product, await assigned(tx, product.category))
  if (problems.length) throw new CatalogError(422, 'INVALID_CATALOG_PRODUCT', problems)
  if (product.active && !existing?.payload.active && !fixture) {
    const brands = (await tx.select({ slug: catalogBrands.slug }).from(catalogBrands)).map(brand => brand.slug)
    const checks = await verifyRecords(tx, product.variants.map(variant => variant.id))
    const readiness = publicationReadiness(product, await assigned(tx, product.category), brands,
      [...checks].map(([variantId, record]) => ({ variantId, current: isCurrentApproval(product, product.variants.find(variant => variant.id === variantId)!, record) })))
    const blockers = readiness.checks.filter(check => !check.ready).map(check => check.key)
    const activeTaxonomy = new Set((await taxonomy(tx)).filter(record => record.active).map(taxonomyKey))
    if (!activeTaxonomy.has('category:' + product.category) || !activeTaxonomy.has('department:' + definition.department)) {
      blockers.push('The category and department must both be active.')
    }
    if (blockers.length) throw new CatalogError(422, 'PUBLICATION_NOT_READY', blockers)
  }
  const storedVariants = existing ? await tx.select().from(catalogVariants).where(eq(catalogVariants.productId, product.id)) : []
  const previousImages = [
    ...(existing?.payload.images ?? []),
    ...storedVariants.flatMap(row => row.payload.images),
  ]
  for (const variant of product.variants) {
    const stored = storedVariants.find(row => row.id === variant.id)
    if (stored?.payload.demoFixture === neonFixture) {
      if (!fixture || variant.sku !== stored.sku) {
        throw new CatalogError(422, 'DEMO_IDENTITY_IS_STABLE')
      }
      variant.demoFixture = neonFixture
    } else if (fixture || variant.sku.startsWith(neonDemoSkuPrefix)) {
      throw new CatalogError(422, 'DEMO_VARIANTS_RESERVED')
    }
  }
  if (storedVariants.some(row => !product.variants.some(variant => variant.id === row.id))) {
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
    if (oldApproval?.status === 'approved' && (!wellness(product) || productFingerprint(product, variant) !== oldApproval.fingerprint)) {
      invalidated.push({ ...oldApproval, status: 'pending', approvedBy: undefined, approvedAt: undefined })
    }
    if (wellness(product) && variant.active && !isCurrentApproval(product, variant, oldApproval)) {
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
    const archivedSlot = (alias?.payload as Variant & { launchSlot?: string } | undefined)?.launchSlot
    const persistedVariant = { ...variantPayload, ...(archivedSlot ? { launchSlot: archivedSlot } : {}) }
    await tx.insert(catalogVariants).values({ id: variantId, productId: id, sku, payload: persistedVariant }).onConflictDoUpdate({
      target: catalogVariants.id,
      set: { sku, payload: persistedVariant },
    })
  }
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
  if (!variant || !wellness(product)) throw new CatalogError(422, 'WELLNESS_SKU_REQUIRED')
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
      const problems = validateProduct({ ...product, variants: [{ ...variant, active: true }] }, await assigned(tx, product.category), true)
      if (problems.length) throw new CatalogError(422, 'INVALID_CATALOG_PRODUCT', problems)
    }
    await writeVerification(tx, record, actor)
    return { ...record, reviewVersion: reviewVersion(record) }
  })
}
