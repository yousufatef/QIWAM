import { sql } from 'drizzle-orm'
import { bigint, boolean, check, index, integer, jsonb, pgEnum, pgTable, serial, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { ZoneCode } from '../../config/delivery'
import { statuses } from '../../lib/commerce'
import type { Copy, Locale } from '../../lib/catalog/types'
import { adminUsers, catalogVariants } from './schema'

export const commerceStatus = pgEnum('commerce_status', statuses)
export const promoKind = pgEnum('commerce_promo_kind', ['percent', 'fixed'])
const money = () => bigint({ mode: 'number' })
const time = () => timestamp({ withTimezone: true })

export const deliveryZones = pgTable('delivery_zones', {
  code: text().$type<ZoneCode>().primaryKey(),
  fee: money(), daysMin: integer(), daysMax: integer(),
  active: boolean().notNull().default(false),
}, table => [check('delivery_zone_valid', sql`
  (${table.fee} is null or ${table.fee} >= 0)
  and (${table.daysMin} is null or ${table.daysMin} > 0)
  and (${table.daysMax} is null or ${table.daysMax} > 0)
  and (${table.daysMin} is null or ${table.daysMax} is null or ${table.daysMax} >= ${table.daysMin})
  and (not ${table.active} or (${table.fee} is not null and ${table.daysMin} is not null and ${table.daysMax} is not null))
`)])

export const commercePromos = pgTable('commerce_promos', {
  code: text().primaryKey(), kind: promoKind().notNull(), value: money().notNull(),
  minSubtotal: money().notNull().default(0), expiresAt: time(), usageLimit: integer(),
  usedCount: integer().notNull().default(0), active: boolean().notNull().default(false),
}, table => [check('commerce_promo_valid', sql`
  ${table.value} > 0 and (${table.kind} <> 'percent' or ${table.value} <= 100)
  and ${table.minSubtotal} >= 0 and ${table.usedCount} >= 0
  and (${table.usageLimit} is null or (${table.usageLimit} > 0 and ${table.usageLimit} >= ${table.usedCount}))
`)])

export const commerceOrders = pgTable('commerce_orders', {
  id: uuid().defaultRandom().primaryKey(),
  number: text().notNull().unique(), idempotencyKey: uuid().notNull().unique(),
  status: commerceStatus().notNull().default('pending'), locale: text().$type<Locale>().notNull(),
  payment: text().$type<'cod'>().notNull().default('cod'),
  customerName: text().notNull(), phone: text().notNull(), email: text(),
  zoneCode: text().$type<ZoneCode>().notNull().references(() => deliveryZones.code),
  zoneName: jsonb().$type<Copy>().notNull(), city: text().notNull(), address: text().notNull(), landmark: text(), notes: text(),
  daysMin: integer().notNull(), daysMax: integer().notNull(),
  subtotal: money().notNull(), discount: money().notNull(), deliveryFee: money().notNull(), total: money().notNull(),
  promoCode: text().references(() => commercePromos.code),
  courier: text(), courierReference: text(), fulfillmentNote: text(),
  createdAt: time().notNull().defaultNow(), updatedAt: time().notNull().defaultNow(),
}, table => [
  index('commerce_orders_status_created_idx').on(table.status, table.createdAt.desc()),
  index('commerce_orders_created_idx').on(table.createdAt.desc()),
  index('commerce_orders_phone_idx').on(table.phone),
  check('commerce_order_totals_valid', sql`${table.subtotal} >= 0 and ${table.discount} between 0 and ${table.subtotal}
    and ${table.deliveryFee} >= 0 and ${table.total} = ${table.subtotal} - ${table.discount} + ${table.deliveryFee}`),
  check('commerce_order_is_cod', sql`${table.payment} = 'cod'`),
])

// Keep bearer credential metadata out of full order rows returned to admin clients.
export const commerceTrackingLinks = pgTable('commerce_tracking_links', {
  orderId: uuid().primaryKey().references(() => commerceOrders.id, { onDelete: 'cascade' }),
  trackingTokenHash: text().notNull().unique(),
  trackingTokenExpiresAt: time(),
}, table => [check('commerce_tracking_hash_valid', sql`${table.trackingTokenHash} ~ '^[0-9a-f]{64}$'`)])

export const commerceOrderItems = pgTable('commerce_order_items', {
  id: serial().primaryKey(), orderId: uuid().notNull().references(() => commerceOrders.id),
  variantId: uuid().notNull().references(() => catalogVariants.id),
  sku: text().notNull(), title: jsonb().$type<Copy>().notNull(), option: jsonb().$type<Copy>().notNull(), image: text(),
  unitPrice: money().notNull(), qty: integer().notNull(), deducted: integer().notNull(),
  restored: integer().notNull().default(0),
}, table => [
  index('commerce_order_items_order_idx').on(table.orderId),
  check('commerce_order_item_valid', sql`${table.unitPrice} >= 0 and ${table.qty} between 1 and 20
    and ${table.deducted} between 0 and ${table.qty} and ${table.restored} between 0 and ${table.deducted}`),
])

export const commerceOrderEvents = pgTable('commerce_order_events', {
  id: serial().primaryKey(), orderId: uuid().notNull().references(() => commerceOrders.id),
  status: commerceStatus().notNull(), actorId: uuid().references(() => adminUsers.id),
  note: text(), at: time().notNull().defaultNow(),
}, table => [index('commerce_order_events_order_idx').on(table.orderId, table.id)])

export const commerceTrackingLimits = pgTable('commerce_tracking_limits', {
  key: text().primaryKey(), hits: integer().notNull(), expiresAt: time().notNull(),
}, table => [index('commerce_tracking_expiry_idx').on(table.expiresAt)])

export const commerceEmailOutbox = pgTable('commerce_email_outbox', {
  id: uuid().defaultRandom().primaryKey(),
  eventKey: text('event_key').notNull().unique(),
  orderId: uuid('order_id').notNull().references(() => commerceOrders.id),
  kind: text().$type<'order_customer' | 'order_owner' | 'status_customer'>().notNull(),
  eventStatus: text('event_status').$type<(typeof statuses)[number]>(),
  state: text().$type<'pending' | 'sending' | 'sent' | 'failed'>().notNull().default('pending'),
  attempts: integer().notNull().default(0),
  availableAt: time().notNull().defaultNow(),
  firstAttemptAt: time(),
  lockedUntil: time(),
  providerId: text('provider_id'),
  failureCode: text('failure_code'),
  createdAt: time().notNull().defaultNow(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
}, table => [index('commerce_email_outbox_ready_idx').on(table.state, table.availableAt)])
