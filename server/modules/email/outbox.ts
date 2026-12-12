import { createHash } from 'node:crypto'
import { vercelPreview } from '../../../config/demo'
import { and, asc, desc, eq, isNull, lte, or, sql } from 'drizzle-orm'
import { database } from '../../db'
import { commerceEmailOutbox, commerceOrderItems, commerceOrders } from '../../db/commerce-schema'
import type { Transaction as Tx } from '../catalog/lock'
import { emailReadiness, sendTransactionalEmail } from './provider'
import { orderEmail } from './templates'

const keyFor = (event: string) => `qawam-${createHash('sha256').update(event).digest('hex')}`

export async function enqueueOrderEmails(tx: Tx, order: typeof commerceOrders.$inferSelect) {
  await tx.insert(commerceEmailOutbox).values([
    { eventKey: keyFor(`${order.id}:order_customer`), orderId: order.id, kind: 'order_customer' },
    { eventKey: keyFor(`${order.id}:order_owner`), orderId: order.id, kind: 'order_owner' },
  ]).onConflictDoNothing()
}

export async function enqueueStatusEmail(tx: Tx, order: typeof commerceOrders.$inferSelect, status: typeof order.status) {
  await tx.insert(commerceEmailOutbox).values({
    eventKey: keyFor(`${order.id}:status:${status}`), orderId: order.id, kind: 'status_customer', eventStatus: status,
  }).onConflictDoNothing()
}

export async function dispatchEmailOutbox(limit = 10) {
  const readiness = vercelPreview() ? 'disabled' : emailReadiness()
  if (readiness !== 'ready') return { readiness, claimed: 0, sent: 0, failed: 0, deferred: 0 }
  const now = new Date()
  const retryDeadline = new Date(now.getTime() - 23 * 60 * 60_000)
  await database().update(commerceEmailOutbox).set({ state: 'failed', lockedUntil: null, failureCode: 'RETRY_WINDOW_EXPIRED' })
    .where(and(or(eq(commerceEmailOutbox.state, 'pending'), eq(commerceEmailOutbox.state, 'sending')),
      lte(commerceEmailOutbox.firstAttemptAt, retryDeadline)))
  const claims = await database().transaction(async tx => {
    const rows = await tx.select().from(commerceEmailOutbox).where(and(
      or(eq(commerceEmailOutbox.state, 'pending'), and(eq(commerceEmailOutbox.state, 'sending'), lte(commerceEmailOutbox.lockedUntil, now))),
      lte(commerceEmailOutbox.availableAt, now), or(isNull(commerceEmailOutbox.lockedUntil), lte(commerceEmailOutbox.lockedUntil, now)),
    )).orderBy(asc(commerceEmailOutbox.createdAt)).limit(Math.max(1, Math.min(limit, 25))).for('update', { skipLocked: true })
    for (const row of rows) await tx.update(commerceEmailOutbox).set({
      state: 'sending', attempts: row.attempts + 1, firstAttemptAt: row.firstAttemptAt ?? now,
      lockedUntil: new Date(now.getTime() + 5 * 60_000),
    }).where(eq(commerceEmailOutbox.id, row.id))
    return rows.map(row => ({ ...row, attempts: row.attempts + 1 }))
  })
  let sent = 0, failed = 0, deferred = 0
  for (const item of claims) {
    try {
      const [order] = await database().select().from(commerceOrders).where(eq(commerceOrders.id, item.orderId))
      if (!order) throw new Error('ORDER_MISSING')
      const recipient = item.kind === 'order_owner' ? process.env.STORE_EMAIL : order.email
      if (!recipient) {
        await database().update(commerceEmailOutbox).set({ state: 'pending', lockedUntil: null, attempts: item.attempts - 1,
          firstAttemptAt: item.firstAttemptAt,
          availableAt: new Date(Date.now() + 60 * 60_000), failureCode: 'RECIPIENT_MISSING' })
          .where(eq(commerceEmailOutbox.id, item.id))
        deferred++
        continue
      }
      const lines = await database().select({ sku: commerceOrderItems.sku, title: commerceOrderItems.title,
        option: commerceOrderItems.option, unitPrice: commerceOrderItems.unitPrice, qty: commerceOrderItems.qty })
        .from(commerceOrderItems).where(eq(commerceOrderItems.orderId, order.id)).orderBy(asc(commerceOrderItems.id))
      const message = orderEmail({ kind: item.kind, status: item.eventStatus, order, items: lines })
      const providerId = await sendTransactionalEmail({ to: recipient, ...message, idempotencyKey: item.eventKey })
      await database().update(commerceEmailOutbox).set({ state: 'sent', providerId, sentAt: new Date(), lockedUntil: null, failureCode: null })
        .where(eq(commerceEmailOutbox.id, item.id))
      sent++
    } catch (error) {
      const failureCode = error instanceof Error && /^[A-Z_]+$/.test(error.message) ? error.message : 'DELIVERY_FAILED'
      const retry = item.attempts < 4
      await database().update(commerceEmailOutbox).set({ state: retry ? 'pending' : 'failed', lockedUntil: null,
        availableAt: new Date(Date.now() + Math.min(6 * 60 * 60_000, 60_000 * 5 ** (item.attempts - 1))), failureCode })
        .where(eq(commerceEmailOutbox.id, item.id))
      if (retry) deferred++
      else failed++
    }
  }
  return { readiness, claimed: claims.length, sent, failed, deferred }
}

export async function emailOutboxStatus() {
  const [counts] = await database().select({
    pending: sql<number>`count(*) filter (where ${commerceEmailOutbox.state} = 'pending')::int`,
    sending: sql<number>`count(*) filter (where ${commerceEmailOutbox.state} = 'sending')::int`,
    sent: sql<number>`count(*) filter (where ${commerceEmailOutbox.state} = 'sent')::int`,
    failed: sql<number>`count(*) filter (where ${commerceEmailOutbox.state} = 'failed')::int`,
  }).from(commerceEmailOutbox)
  const recent = await database().select({ kind: commerceEmailOutbox.kind, state: commerceEmailOutbox.state,
    attempts: commerceEmailOutbox.attempts, failureCode: commerceEmailOutbox.failureCode,
    createdAt: commerceEmailOutbox.createdAt, sentAt: commerceEmailOutbox.sentAt })
    .from(commerceEmailOutbox).orderBy(desc(commerceEmailOutbox.createdAt)).limit(20)
  return { readiness: emailReadiness(), counts, recent }
}
