import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { and, asc, count, desc, eq, gt, gte, ilike, inArray, lt, lte, or, sql } from 'drizzle-orm'
import type { z } from 'zod'
import { governorates } from '../../../config/delivery'
import { demoPin, neonDemoEnabled, neonDemoSkuPrefix, neonFixture, orderPlacementQuoteOnly, previewOrdersEnabled, previewOrdersRequested, productionOrdersEnabled, vercelPreview } from '../../../config/demo'
import { variantLabel } from '../../../lib/catalog/copy'
import { courierHandoffReady, egyptPhone, eligiblePromo, privateTokenPattern, statuses, totals, transitions, type DeliveryZone, type OrderReceipt, type QuoteView, type Status, type TrackingView } from '../../../lib/commerce'
import type { Actor } from '../../../lib/catalog/types'
import { database } from '../../db'
import { commerceOrderEvents, commerceOrderItems, commerceOrders, commercePromos, commerceTrackingLimits, commerceTrackingLinks, deliveryZones } from '../../db/commerce-schema'
import { catalogProducts, catalogVariants } from '../../db/schema'
import { CatalogError } from '../../shared/errors'
import { eligibleCatalog } from '../catalog/service'
import { lockCatalog, type Transaction } from '../catalog/lock'
import { orderNumber, type PlaceInput, type QuoteInput, type fulfillmentInput, type orderQuery, type promoInput, type trackingInput, type transitionInput, type zoneInput } from './schemas'
import { enqueueOrderEmails, enqueueStatusEmail } from '../email/outbox'
import { notifyAdminTelegram } from '../notifications/telegram-admin'

type ZoneRow = typeof deliveryZones.$inferSelect
type VariantRow = typeof catalogVariants.$inferSelect
type Order = typeof commerceOrders.$inferSelect

function zoneView(row: ZoneRow): DeliveryZone | undefined {
  const { code, fee, daysMin, daysMax, active } = row
  if (neonDemoEnabled() && !previewOrdersRequested() && (code === 'cairo' || code === 'giza')) {
    return { code, name: governorates[code], fee: code === 'cairo' ? 65 : 80, daysMin: 2, daysMax: 4 }
  }
  if (active && fee !== null && daysMin !== null && daysMax !== null) return { code, name: governorates[code], fee, daysMin, daysMax }
}

export async function activeZones() {
  return (await database().select().from(deliveryZones).orderBy(asc(deliveryZones.code))).flatMap(row => {
    const zone = zoneView(row)
    return zone ? [zone] : []
  })
}

function requestedQuantities(lines: QuoteInput['lines']) {
  const quantities = new Map<string, number>()
  for (const line of lines) quantities.set(line.id, (quantities.get(line.id) ?? 0) + line.qty)
  if ([...quantities.values()].some(qty => qty > 20)) throw new CatalogError(422, 'QUANTITY_LIMIT')
  return quantities
}

async function makeQuote(tx: Transaction, input: QuoteInput, lock: boolean) {
  const quantities = requestedQuantities(input.lines)
  const ids = [...quantities.keys()].sort()
  const zoneQuery = tx.select().from(deliveryZones).where(eq(deliveryZones.code, input.zone))
  const [zoneRow] = await (lock ? zoneQuery.for('share') : zoneQuery)
  const zone = zoneRow && zoneView(zoneRow)
  if (!zone) throw new CatalogError(422, 'DELIVERY_UNAVAILABLE')
  const locked = lock ? await tx.select().from(catalogVariants).where(inArray(catalogVariants.id, ids))
    .orderBy(asc(catalogVariants.id)).for('update') : []
  const products = await eligibleCatalog(tx, { variantIds: ids })
  const byId = new Map(products.flatMap(product => product.variants.map(variant => [variant.id, { product, variant }] as const)))
  const failures = ids.filter(id => {
    const stock = byId.get(id)?.variant.stock
    return stock === undefined || (stock !== null && stock < (quantities.get(id) ?? 0))
  })
  if (failures.length) throw new CatalogError(409, 'OUT_OF_STOCK', failures)
  const lines = ids.map(id => {
    const item = byId.get(id)
    if (!item) throw new CatalogError(409, 'OUT_OF_STOCK', [id])
    const { product, variant } = item
    return {
      id, qty: quantities.get(id) ?? 0, sku: variant.sku, title: product.title,
      option: { en: variantLabel(variant, 'en'), ar: variantLabel(variant, 'ar') },
      unitPrice: variant.price, image: (variant.images[0] ?? product.images[0])?.url ?? null,
    }
  })
  const subtotal = lines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0)
  const promoQuery = tx.select().from(commercePromos).where(eq(commercePromos.code, input.promo ?? ''))
  const [record] = input.promo ? await (lock ? promoQuery.for('update') : promoQuery) : []
  if (input.promo && (!record || !eligiblePromo(record, subtotal, new Date()))) throw new CatalogError(422, 'INVALID_PROMO')
  const priced = totals(subtotal, zone.fee, record)
  const fingerprint = createHash('sha256').update(JSON.stringify([lines, zone, priced, record?.code])).digest('hex')
  return { quote: { ...priced, zone, lines, fingerprint } satisfies QuoteView, locked, promo: record }
}

export async function quote(input: QuoteInput) {
  return database().transaction(async tx => (await makeQuote(tx, input, false)).quote,
    { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

function commerceHmac(scope: string, value: string) {
  const secret = process.env.ADMIN_JWT_SECRET
  if (!secret || secret.length < 32) throw new Error('Commerce signing secret is unavailable')
  return createHmac('sha256', secret).update('commerce:' + scope + ':' + value).digest('base64url')
}
function trackingToken(order: Pick<Order, 'id' | 'number'>) {
  return commerceHmac('tracking', order.id + ':' + order.number)
}
async function setStock(tx: Transaction, variant: VariantRow, stock: number) {
  await tx.update(catalogVariants).set({ payload: { ...variant.payload, stock } }).where(eq(catalogVariants.id, variant.id))
}
async function bumpCatalogVersions(tx: Transaction, productIds: Set<string>) {
  if (productIds.size) await tx.update(catalogProducts).set({ version: sql`${catalogProducts.version} + 1` })
    .where(inArray(catalogProducts.id, [...productIds]))
}

export async function orderTargetMatches(reader: Pick<Reader, 'execute'> = database()) {
  const { rows: [target] } = await reader.execute<{ branch: string | null; schema: string; database_name: string }>(sql`
    select current_setting('neon.branch_id', true) as branch, current_schema() as schema, current_database() as database_name
  `)
  return Boolean(target?.branch && demoPin(target.branch) === process.env.QAWAM_NEON_DEMO_BRANCH &&
    target.schema === 'public' && target.database_name === 'neondb')
}

export async function checkoutQuoteOnly() {
  return orderPlacementQuoteOnly() || ((previewOrdersEnabled() || productionOrdersEnabled()) && !await orderTargetMatches())
}

export async function previewOrderReadiness() {
  return database().transaction(async tx => {
    if (!await orderTargetMatches(tx)) throw new CatalogError(403, 'PREVIEW_DATABASE_MISMATCH')
    const { rows: [result] } = await tx.execute<{ products: number; variants: number; catalog_identity: string;
      delivery_zones: number; commerce_schema_ready: boolean }>(sql`
      select
        (select count(*)::int from catalog_products where payload->>'demoFixture' = ${neonFixture}) as products,
        (select count(*)::int from catalog_variants where payload->>'demoFixture' = ${neonFixture}) as variants,
        (select md5(coalesce(string_agg(id::text, ',' order by id), '')) from catalog_products) as catalog_identity,
        (select count(*)::int from delivery_zones where active and fee is not null and "daysMin" is not null and "daysMax" is not null) as delivery_zones,
        (to_regclass('public.commerce_orders') is not null and to_regclass('public.commerce_order_items') is not null and
          to_regclass('public.commerce_order_events') is not null and to_regclass('public.commerce_tracking_limits') is not null)
          as commerce_schema_ready
    `)
    return { database: 'neondb', schema: 'public', approvedBranch: true, ordersEnabled: previewOrdersEnabled(),
      fixtureProducts: result.products, fixtureVariants: result.variants, catalogIdentity: result.catalog_identity,
      configuredDeliveryZones: result.delivery_zones, commerceSchemaReady: result.commerce_schema_ready }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

export function requireOrderPlacement() {
  if (orderPlacementQuoteOnly()) {
    throw new CatalogError(403, neonDemoEnabled() || previewOrdersRequested() ? 'DEMO_ORDER_PLACEMENT_DISABLED' : 'ORDER_PLACEMENT_DISABLED')
  }
}

async function requirePreviewOrderTarget(reader: Reader) {
  if (previewOrdersRequested() && (!previewOrdersEnabled() || !await orderTargetMatches(reader))) {
    throw new CatalogError(403, 'DEMO_ORDER_PLACEMENT_DISABLED')
  }
}

async function requireProductionOrderTarget(reader: Reader) {
  if (productionOrdersEnabled() && !await orderTargetMatches(reader)) throw new CatalogError(403, 'ORDER_PLACEMENT_DISABLED')
}

export async function replayOrder(key: string) {
  const db = database()
  await requirePreviewOrderTarget(db)
  await requireProductionOrderTarget(db)
  const [order] = await db.select().from(commerceOrders).where(eq(commerceOrders.idempotencyKey, key))
  return order && receipt(db, order)
}

export async function placeOrder(key: string, input: PlaceInput) {
  requireOrderPlacement()
  const allowNeonFixtures = previewOrdersEnabled()
  const result = await database().transaction(async tx => {
    await requirePreviewOrderTarget(tx)
    await requireProductionOrderTarget(tx)
    await tx.execute(sql`select pg_advisory_xact_lock(20261204, hashtext(${key}))`)
    const [existing] = await tx.select().from(commerceOrders).where(eq(commerceOrders.idempotencyKey, key))
    if (existing) return { receipt: await receipt(tx, existing), notification: undefined }

    await lockCatalog(tx)
    const { quote, locked, promo } = await makeQuote(tx, input, true)
    if (locked.some(variant => (variant.payload.demoFixture || variant.sku.startsWith(neonDemoSkuPrefix)) &&
      !(allowNeonFixtures && variant.payload.demoFixture === neonFixture && variant.sku.startsWith(neonDemoSkuPrefix)))) {
      throw new CatalogError(403, 'DEMO_ORDER_PLACEMENT_DISABLED')
    }
    if (quote.fingerprint !== input.fingerprint) throw new CatalogError(409, 'QUOTE_CHANGED')
    const number = 'QW-' + randomBytes(8).toString('hex').toUpperCase()
    const orderRef = { id: crypto.randomUUID(), number }
    const lookupToken = trackingToken(orderRef)
    const [order] = await tx.insert(commerceOrders).values({
      ...orderRef, idempotencyKey: key, locale: input.locale, ...input.customer, zoneCode: quote.zone.code, zoneName: quote.zone.name,
      daysMin: quote.zone.daysMin, daysMax: quote.zone.daysMax, subtotal: quote.subtotal, discount: quote.discount,
      deliveryFee: quote.deliveryFee, total: quote.total, promoCode: promo?.code,
    }).returning()
    const changed = new Set<string>()
    const snapshots = []
    const variants = new Map(locked.map(variant => [variant.id, variant]))
    for (const { id, ...line } of quote.lines) {
      const variant = variants.get(id)
      if (!variant) throw new CatalogError(409, 'OUT_OF_STOCK', [id])
      const stock = variant.payload.stock
      if (stock !== null) {
        await setStock(tx, variant, stock - line.qty)
        changed.add(variant.productId)
      }
      snapshots.push({ ...line, orderId: order.id, variantId: id, deducted: stock === null ? 0 : line.qty })
    }
    await bumpCatalogVersions(tx, changed)
    await tx.insert(commerceOrderItems).values(snapshots)
    await tx.insert(commerceOrderEvents).values({ orderId: order.id, status: 'pending' })
    if (!vercelPreview()) await enqueueOrderEmails(tx, order)
    if (promo) await tx.update(commercePromos).set({ usedCount: promo.usedCount + 1 }).where(eq(commercePromos.code, promo.code))
    return {
      receipt: { number, lookupToken, total: order.total, lines: quote.lines.map(({ id, qty }) => ({ id, qty })) },
      notification: { kind: 'new_order' as const, order, items: quote.lines },
    }
  })
  if (result.notification) void notifyAdminTelegram(result.notification)
  return result.receipt
}

type Reader = Transaction | ReturnType<typeof database>
async function receipt(reader: Reader, order: Order): Promise<OrderReceipt> {
  const lines = await reader.select({ id: commerceOrderItems.variantId, qty: commerceOrderItems.qty })
    .from(commerceOrderItems).where(eq(commerceOrderItems.orderId, order.id))
  return { number: order.number, lookupToken: trackingToken(order), total: order.total, lines }
}
const notFound = () => new CatalogError(404, 'ORDER_NOT_FOUND')

export async function orderDetail(number: string) {
  return database().transaction(async tx => {
    const [order] = await tx.select().from(commerceOrders).where(eq(commerceOrders.number, number))
    if (!order) throw notFound()
    return { order, ...await history(tx, order.id) }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}
function history(reader: Reader, id: string) {
  return Promise.all([
    reader.select().from(commerceOrderItems).where(eq(commerceOrderItems.orderId, id)).orderBy(asc(commerceOrderItems.id)),
    reader.select().from(commerceOrderEvents).where(eq(commerceOrderEvents.orderId, id)).orderBy(asc(commerceOrderEvents.id)),
  ]).then(([items, events]) => ({ items, events }))
}

export const orderPageSize = 25
export async function orderNotifications(readThrough: number) {
  const unread = and(eq(commerceOrderEvents.status, 'pending'), gt(commerceOrderEvents.id, readThrough))
  return database().transaction(async tx => {
    // Placement holds the catalog transaction lock until commit, so creation event IDs are visible in order.
    const [{ cursor, unreadCount }] = await tx.select({
      cursor: sql<number>`coalesce(max(${commerceOrderEvents.id}), ${readThrough})`,
      unreadCount: count(),
    }).from(commerceOrderEvents).where(unread)
    const [{ pending }] = await tx.select({ pending: count() }).from(commerceOrders)
      .where(eq(commerceOrders.status, 'pending'))
    const recent = unreadCount ? await tx.select({ number: commerceOrders.number })
      .from(commerceOrderEvents).innerJoin(commerceOrders, eq(commerceOrders.id, commerceOrderEvents.orderId))
      .where(unread).orderBy(desc(commerceOrderEvents.id)).limit(5) : []
    return { cursor, unreadCount, pending, recent: recent.map(order => order.number) }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

export async function listOrders(params: z.infer<typeof orderQuery>) {
  const { q, status, from, to, page, sort } = params
  const sortColumns = sort === 'oldest' ? [asc(commerceOrders.createdAt)]
    : sort === 'total-high' ? [desc(commerceOrders.total), desc(commerceOrders.createdAt)]
    : sort === 'total-low' ? [asc(commerceOrders.total), desc(commerceOrders.createdAt)]
    : [desc(commerceOrders.createdAt)]
  const term = q && '%' + q.replace(/[\\%_]/g, char => '\\' + char) + '%'
  const phone = q && egyptPhone(q)
  const dateAtCairo = (date: string) => sql`(${date}::date::timestamp at time zone 'Africa/Cairo')`
  const filters = and(status ? eq(commerceOrders.status, status) : undefined,
    from ? gte(commerceOrders.createdAt, dateAtCairo(from)) : undefined,
    to ? lt(commerceOrders.createdAt, sql`((${to}::date + 1)::timestamp at time zone 'Africa/Cairo')`) : undefined,
    term ? or(ilike(commerceOrders.number, term), ilike(commerceOrders.customerName, term),
      phone ? eq(commerceOrders.phone, phone) : ilike(commerceOrders.phone, term)) : undefined)
  return database().transaction(async tx => {
    const [{ total }] = await tx.select({ total: count() }).from(commerceOrders).where(filters)
    const statusRows = await tx.select({ status: commerceOrders.status, total: count() }).from(commerceOrders).groupBy(commerceOrders.status)
    const statusCounts = Object.fromEntries(statuses.map(status => [status, 0])) as Record<Status, number>
    for (const row of statusRows) statusCounts[row.status] = row.total
    const currentPage = Math.min(page, Math.max(1, Math.ceil(total / orderPageSize)))
    const items = await tx.select().from(commerceOrders).where(filters).orderBy(...sortColumns, asc(commerceOrders.number))
      .limit(orderPageSize).offset((currentPage - 1) * orderPageSize)
    return { items, total, statusCounts, page: currentPage }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}

async function restore(tx: Transaction, order: Order) {
  await lockCatalog(tx)
  const items = await tx.select().from(commerceOrderItems).where(eq(commerceOrderItems.orderId, order.id))
  const finite = items.filter(item => item.deducted > 0)
  if (finite.length) {
    const rows = await tx.select().from(catalogVariants).where(inArray(catalogVariants.id, finite.map(item => item.variantId)))
      .orderBy(asc(catalogVariants.id)).for('update')
    const changed = new Set<string>()
    for (const item of finite) {
      const variant = rows.find(row => row.id === item.variantId)
      if (!variant) throw new CatalogError(409, 'RESTORATION_FAILED')
      if (variant.payload.stock === null) continue
      const restored = item.deducted - item.restored
      const stock = variant.payload.stock + restored
      if (stock > 2147483647) throw new CatalogError(409, 'RESTORATION_FAILED')
      await setStock(tx, variant, stock)
      changed.add(variant.productId)
      await tx.update(commerceOrderItems).set({ restored: item.restored + restored }).where(eq(commerceOrderItems.id, item.id))
    }
    await bumpCatalogVersions(tx, changed)
  }
  if (order.promoCode) await tx.update(commercePromos).set({ usedCount: sql`greatest(0, ${commercePromos.usedCount} - 1)` })
    .where(eq(commercePromos.code, order.promoCode))
}

export async function transitionOrder(number: string, change: z.infer<typeof transitionInput>, actor: Actor) {
  const result = await database().transaction(async tx => {
    await requirePreviewOrderTarget(tx)
    const [order] = await tx.select().from(commerceOrders).where(eq(commerceOrders.number, number)).for('update')
    if (!order) throw notFound()
    if (order.status === change.to) return { status: change.to, changed: false, order }
    if (order.status !== change.from) throw new CatalogError(409, 'ORDER_STATUS_CHANGED')
    if (!transitions[order.status].includes(change.to)) throw new CatalogError(422, 'INVALID_TRANSITION')
    if (['shipped', 'out_for_delivery', 'delivered'].includes(change.to) && !courierHandoffReady(order.courier, order.courierReference)) {
      throw new CatalogError(422, 'COURIER_HANDOFF_REQUIRED')
    }
    if (change.to === 'cancelled') {
      if (!change.reason) throw new CatalogError(422, 'CANCELLATION_REASON_REQUIRED')
      if (['shipped', 'out_for_delivery'].includes(order.status) && !change.returned) throw new CatalogError(422, 'CONFIRM_PHYSICAL_RETURN')
      await restore(tx, order)
    }
    const now = new Date()
    await tx.update(commerceOrders).set({ status: change.to, updatedAt: now }).where(eq(commerceOrders.id, order.id))
    await tx.update(commerceTrackingLinks).set({ trackingTokenExpiresAt: trackingExpiry(change.to, now) })
      .where(eq(commerceTrackingLinks.orderId, order.id))
    await tx.insert(commerceOrderEvents).values({ orderId: order.id, actorId: actor.id, status: change.to,
      note: change.to === 'cancelled' ? change.reason : undefined, at: now })
    if (!vercelPreview()) await enqueueStatusEmail(tx, { ...order, status: change.to, updatedAt: now }, change.to)
    return { status: change.to, changed: true, order }
  })
  if (result.changed) void notifyAdminTelegram({
    kind: 'status_change', order: result.order, oldStatus: result.order.status, newStatus: result.status,
  })
  return { status: result.status }
}

export async function fulfillOrder(number: string, values: z.infer<typeof fulfillmentInput>) {
  return database().transaction(async tx => {
    await requirePreviewOrderTarget(tx)
    const [order] = await tx.select({ status: commerceOrders.status }).from(commerceOrders)
      .where(eq(commerceOrders.number, number)).for('update')
    if (!order || !transitions[order.status].length) throw new CatalogError(409, 'FULFILLMENT_UNAVAILABLE')
    if (['shipped', 'out_for_delivery'].includes(order.status) && !courierHandoffReady(values.courier, values.courierReference)) {
      throw new CatalogError(422, 'COURIER_HANDOFF_REQUIRED')
    }
    await tx.update(commerceOrders).set({ ...values, updatedAt: new Date() }).where(eq(commerceOrders.number, number))
    return { number }
  })
}

function requireOwner(actor: Actor) {
  if (actor.role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
}
export async function deliverySettings(actor: Actor) {
  requireOwner(actor)
  return database().select().from(deliveryZones).orderBy(asc(deliveryZones.code))
}
export async function saveDelivery(values: z.infer<typeof zoneInput>, actor: Actor) {
  requireOwner(actor)
  return (await database().insert(deliveryZones).values(values).onConflictDoUpdate({ target: deliveryZones.code, set: values }).returning())[0]
}
export async function deactivateDelivery(code: z.infer<typeof zoneInput>['code'], actor: Actor) {
  requireOwner(actor)
  return database().transaction(async tx => {
    await lockCatalog(tx)
    const [zone] = await tx.update(deliveryZones).set({ active: false })
      .where(eq(deliveryZones.code, code)).returning()
    if (!zone) throw new CatalogError(404, 'DELIVERY_ZONE_NOT_FOUND')
    return zone
  })
}
export async function promotionSettings(actor: Actor) {
  requireOwner(actor)
  return database().select().from(commercePromos).orderBy(asc(commercePromos.code))
}
export async function savePromotion(input: z.infer<typeof promoInput>, actor: Actor) {
  requireOwner(actor)
  return database().transaction(async tx => {
    const [current] = await tx.select().from(commercePromos).where(eq(commercePromos.code, input.code)).for('update')
    if (current && input.usageLimit !== null && input.usageLimit < current.usedCount) throw new CatalogError(422, 'PROMO_LIMIT_BELOW_USAGE')
    const values = { ...input, expiresAt: input.expiresAt ? new Date(input.expiresAt) : null }
    return (await tx.insert(commercePromos).values(values).onConflictDoUpdate({ target: commercePromos.code, set: values }).returning())[0]
  })
}
export async function deletePromotion(code: string, actor: Actor) {
  requireOwner(actor)
  return database().transaction(async tx => {
    const [promotion] = await tx.select().from(commercePromos).where(eq(commercePromos.code, code)).for('update')
    if (!promotion) throw new CatalogError(404, 'PROMOTION_NOT_FOUND')
    const [order] = await tx.select({ id: commerceOrders.id }).from(commerceOrders)
      .where(eq(commerceOrders.promoCode, code)).limit(1)
    if (promotion.usedCount > 0 || order) throw new CatalogError(409, 'PROMOTION_IN_USE')
    await tx.delete(commercePromos).where(eq(commercePromos.code, code))
    return { ok: true }
  })
}

export async function limitTracking(ip: string, scope: 'phone' | 'issue' | 'resolve' = 'phone') {
  const key = commerceHmac(scope === 'phone' ? 'tracking-limit' : 'tracking-limit-' + scope, ip)
  const maximum = scope === 'resolve' ? 180 : scope === 'issue' ? 30 : 10
  const now = new Date()
  const expiresAt = new Date(now.getTime() + 600000)
  const expired = lte(commerceTrackingLimits.expiresAt, now)
  const db = database()
  const [row] = await db.insert(commerceTrackingLimits).values({ key, hits: 1, expiresAt })
    .onConflictDoUpdate({ target: commerceTrackingLimits.key, set: {
      hits: sql`case when ${expired} then 1 else ${commerceTrackingLimits.hits} + 1 end`,
      expiresAt: sql`case when ${expired} then excluded."expiresAt" else ${commerceTrackingLimits.expiresAt} end`,
    }, setWhere: or(expired, lt(commerceTrackingLimits.hits, maximum)) }).returning({ hits: commerceTrackingLimits.hits })
  if (!row) throw new CatalogError(429, 'TRACKING_RATE_LIMIT')
  if (row.hits === 1) await db.delete(commerceTrackingLimits).where(lt(commerceTrackingLimits.expiresAt, now))
}

const trackingMismatch = () => new CatalogError(404, 'TRACKING_NOT_FOUND')
export async function lookup(number: string, phone: string, ip: string) {
  await limitTracking(ip)
  const normalized = egyptPhone(phone)
  if (!normalized || !orderNumber.test(number)) throw trackingMismatch()
  const [order] = await database().select().from(commerceOrders)
    .where(and(eq(commerceOrders.number, number), eq(commerceOrders.phone, normalized)))
  if (!order) throw trackingMismatch()
  return { number, token: trackingToken(order) }
}

export function trackingExpiry(status: Status, at: Date) {
  return transitions[status].length ? null : new Date(at.getTime() + 30 * 86400000)
}

function privateDigest(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

async function authorizedOrder(tx: Transaction, number: string, token: string, lock = false) {
  if (!orderNumber.test(number) || !privateTokenPattern.test(token)) throw trackingMismatch()
  const query = tx.select().from(commerceOrders).where(eq(commerceOrders.number, number))
  const [order] = await (lock ? query.for('update') : query)
  if (!order || !timingSafeEqual(Buffer.from(token), Buffer.from(trackingToken(order)))) throw trackingMismatch()
  return order
}

export async function issueTrackingLink(number: string, lookupToken: string) {
  return database().transaction(async tx => {
    await requirePreviewOrderTarget(tx)
    await requireProductionOrderTarget(tx)
    // Serialize with status transitions and other issuers. Every successful retry
    // replaces the previous digest, so only the last committed link works.
    const order = await authorizedOrder(tx, number, lookupToken, true)
    let trackingTokenExpiresAt = null
    if (!transitions[order.status].length) {
      const [event] = await tx.select({ at: commerceOrderEvents.at }).from(commerceOrderEvents)
        .where(and(eq(commerceOrderEvents.orderId, order.id), eq(commerceOrderEvents.status, order.status)))
        .orderBy(desc(commerceOrderEvents.id)).limit(1)
      trackingTokenExpiresAt = trackingExpiry(order.status, event?.at ?? order.updatedAt)
      if (!trackingTokenExpiresAt || trackingTokenExpiresAt.getTime() <= Date.now()) throw trackingMismatch()
    }
    const token = randomBytes(32).toString('base64url')
    const values = { trackingTokenHash: privateDigest(token), trackingTokenExpiresAt }
    await tx.insert(commerceTrackingLinks).values({ orderId: order.id, ...values })
      .onConflictDoUpdate({ target: commerceTrackingLinks.orderId, set: values })
    return { token }
  })
}

export async function track(input: z.infer<typeof trackingInput>): Promise<TrackingView> {
  return database().transaction(async tx => {
    const portable = 'privateToken' in input
    let order: Order
    if (portable) {
      if (!privateTokenPattern.test(input.privateToken)) throw trackingMismatch()
      await requirePreviewOrderTarget(tx)
      await requireProductionOrderTarget(tx)
      const [link] = await tx.select({ order: commerceOrders, expiresAt: commerceTrackingLinks.trackingTokenExpiresAt })
        .from(commerceTrackingLinks).innerJoin(commerceOrders, eq(commerceTrackingLinks.orderId, commerceOrders.id))
        .where(eq(commerceTrackingLinks.trackingTokenHash, privateDigest(input.privateToken)))
      if (!link) throw trackingMismatch()
      if (link.expiresAt && link.expiresAt.getTime() <= Date.now()) throw new CatalogError(404, 'TRACKING_LINK_EXPIRED')
      order = link.order
    } else order = await authorizedOrder(tx, input.number, input.token)
    const { items, events } = await history(tx, order.id)
    const { status, subtotal, discount, deliveryFee, total, city, zoneName, locale, daysMin, daysMax, courier, courierReference } = order
    return { number: order.number, createdAt: order.createdAt.toISOString(), status, subtotal, discount, deliveryFee, total, daysMin, daysMax,
      ...(!portable && { city, zone: zoneName, locale, courier, courierReference }),
      lines: items.map(({ variantId, sku, title, option, unitPrice, qty, image }, index) => ({
        ...(portable ? { id: String(index) } : { id: variantId, sku }), title, option, unitPrice, qty, image,
      })),
      events: events.map(({ status, at }) => ({ status, at: at.toISOString() })),
    }
  }, { isolationLevel: 'repeatable read', accessMode: 'read only' })
}
