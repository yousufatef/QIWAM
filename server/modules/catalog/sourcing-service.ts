import { createHash } from 'node:crypto'
import { eq } from 'drizzle-orm'
import { database } from '../../db'
import { catalogProducts, catalogVariants } from '../../db/schema'
import { CatalogError } from '../../shared/errors'
import { missingSourcing, sourcingLabels, sourcingStatus, sourcingSummary } from '../../../lib/catalog/sourcing'
import type { Actor, PlannedVariant, SourcingData } from '../../../lib/catalog/types'
import { adminCatalog, lockCatalog, type Transaction } from './service'
import { exportSourcing, parseSourcingCsv, sourcingFields } from './sourcing-csv'
import { sourcingDataInput } from './sourcing-schemas'

type ProductRow = typeof catalogProducts.$inferSelect

const identity = (value?: string) => value?.normalize('NFKC').trim().toLowerCase()
const same = (a: SourcingData, b: SourcingData) => sourcingFields.every(field => a[field] === b[field])

function updatedPlan(plan: PlannedVariant, data: SourcingData, actor: Actor): PlannedVariant {
  if (same(plan.sourcing?.data ?? {}, data)) return plan
  return { ...plan, sourcing: { data, updatedAt: new Date().toISOString(), updatedBy: actor.id } }
}

function planAt(products: ProductRow[], slug: string, key: string) {
  const product = products.find(row => row.slug === slug)
  const plan = product?.payload.plannedVariants?.find(option => option.key === key)
  if (!product || !plan) throw new CatalogError(404, 'SOURCING_PLAN_NOT_FOUND')
  return { product, plan }
}

function replacePlan(product: ProductRow, plan: PlannedVariant) {
  product.payload = { ...product.payload, plannedVariants: product.payload.plannedVariants?.map(item => item.key === plan.key ? plan : item) }
}

type CommercialVariant = { sku: string; productId: string; payload: { launchSlot?: string } }
function conflicts(products: ProductRow[], commercial: CommercialVariant[], product: ProductRow, plan: PlannedVariant) {
  const data = plan.sourcing?.data
  if (!data) return []
  const errors: string[] = []
  for (const field of ['sku', 'barcode'] as const) {
    const value = identity(data[field])
    if (!value) continue
    if (products.some(row => row.payload.plannedVariants?.some(option =>
      (row.id !== product.id || option.key !== plan.key) && identity(option.sourcing?.data[field]) === value))) {
      errors.push(sourcingLabels[field] + ' is assigned to another plan.')
    }
    if (field === 'sku' && commercial.some(variant => identity(variant.sku) === value &&
      (variant.productId !== product.id || variant.payload.launchSlot !== plan.key))) {
      errors.push('SKU belongs to another commercial variant.')
    }
  }
  return errors
}

function state({ category, payload }: ProductRow, plan: PlannedVariant) {
  const product = { category, type: payload.type }
  return { status: sourcingStatus(product, plan), missing: missingSourcing(product, plan.sourcing?.data).map(key => sourcingLabels[key]) }
}
async function write(tx: Transaction, product: ProductRow) {
  await tx.update(catalogProducts).set({ payload: product.payload, version: product.version + 1 })
    .where(eq(catalogProducts.id, product.id))
}

export async function sourcingCatalog() {
  const items = (await adminCatalog()).filter(({ product }) => product.plannedVariants?.length)
  return { items, summary: sourcingSummary(items.map(item => item.product)) }
}

export async function downloadSourcing() {
  return exportSourcing((await sourcingCatalog()).items)
}

export async function saveSourcing(slug: string, key: string, version: number, data: SourcingData, actor: Actor) {
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const products = await tx.select().from(catalogProducts)
    const { product, plan } = planAt(products, slug, key)
    if (version !== product.version) throw new CatalogError(409, 'SOURCING_VERSION_CONFLICT')
    const next = updatedPlan(plan, data, actor)
    const errors = conflicts(products, await tx.select().from(catalogVariants), product, next)
    if (errors.length) throw new CatalogError(422, 'INVALID_SOURCING', errors)
    if (next !== plan) { replacePlan(product, next); await write(tx, product) }
    return { plan: next, version: product.version + Number(next !== plan), ...state(product, next) }
  })
}

export async function verifySourcing(slug: string, key: string, version: number, actor: Actor) {
  if (actor.role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const products = await tx.select().from(catalogProducts)
    const { product, plan } = planAt(products, slug, key)
    if (product.version !== version) throw new CatalogError(409, 'SOURCING_VERSION_CONFLICT')
    if (!plan.sourcing || state(product, plan).missing.length) throw new CatalogError(422, 'SOURCING_INCOMPLETE', state(product, plan).missing)
    const errors = conflicts(products, await tx.select().from(catalogVariants), product, plan)
    if (errors.length) throw new CatalogError(422, 'INVALID_SOURCING', errors)
    if (plan.sourcing.verifiedAt && plan.sourcing.verifiedBy) return { plan, version, ...state(product, plan) }
    const verified = { ...plan, sourcing: { ...plan.sourcing, verifiedAt: new Date().toISOString(), verifiedBy: actor.id } }
    replacePlan(product, verified)
    await write(tx, product)
    return { plan: verified, version: product.version + 1, ...state(product, verified) }
  })
}

export async function importSourcing(csv: string, preview: string | undefined, actor: Actor) {
  let incoming: ReturnType<typeof parseSourcingCsv>
  try { incoming = parseSourcingCsv(csv) }
  catch (error) { throw new CatalogError(422, 'INVALID_SOURCING_CSV', error instanceof Error ? error.message : undefined) }
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const products = await tx.select().from(catalogProducts)
    const commercial = await tx.select().from(catalogVariants)
    const touched = new Map<string, ProductRow>()
    const seen = new Set<string>()
    const token = createHash('sha256').update(JSON.stringify([csv, products.map(row => [row.id, row.version]).sort()])).digest('hex')
    if (preview && preview !== token) throw new CatalogError(409, 'SOURCING_PREVIEW_STALE')
    const rows = incoming.map(row => {
      const key = row.slug + ':' + row.key
      const errors: string[] = []
      if (seen.has(key)) errors.push('This product and plan are repeated in the CSV.')
      seen.add(key)
      const payload = sourcingDataInput.safeParse(row.candidate)
      if (!payload.success) errors.push(...payload.error.issues.map(issue => issue.path.join('.') + ' · ' + issue.message))
      const product = products.find(item => item.slug === row.slug)
      const plan = product?.payload.plannedVariants?.find(item => item.key === row.key)
      if (!product || !plan) errors.push('Product and plan key do not match an existing option.')
      else {
        if (row.version !== product.version) errors.push('Product version changed. Export a fresh CSV.')
        if (row.title.en !== product.payload.title.en) errors.push('English product title does not match this product and plan. Export a fresh CSV.')
        if (row.title.ar !== product.payload.title.ar) errors.push('Arabic product title does not match this product and plan. Export a fresh CSV.')
      }
      const valid = !errors.length && product && plan && payload.success
      const next = valid ? updatedPlan(plan, payload.data, actor) : plan
      const changed = !!(valid && next && next !== plan)
      if (changed && product && next) {
        replacePlan(product, next)
        touched.set(product.id, product)
      }
      return { row: row.row, slug: row.slug, key: row.key, title: product?.payload.title ?? row.title, errors, changed, product, plan: next }
    })
    const review = rows.map(({ product, plan, ...row }) => {
      if (product && plan) row.errors.push(...conflicts(products, commercial, product, plan))
      return { ...row, ...(product && plan ? state(product, plan) : { status: undefined, missing: [] }) }
    })
    const canApply = review.every(row => row.errors.length === 0)
    if (preview && !canApply) throw new CatalogError(422, 'SOURCING_IMPORT_INVALID')
    if (preview) for (const product of touched.values()) await write(tx, product)
    return { preview: token, rows: review, canApply, applied: !!preview, changedProducts: touched.size }
  })
}
