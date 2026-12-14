import { SITE } from '../../../config/site'
import { statuses, statusLabels } from '../../../lib/commerce'
import type { commerceOrderItems, commerceOrders } from '../../db/commerce-schema'

type Order = typeof commerceOrders.$inferSelect
type OrderLine = Pick<typeof commerceOrderItems.$inferSelect, 'title' | 'qty' | 'unitPrice'>
type NewOrderNotification = {
  kind: 'new_order'
  order: Order
  items: OrderLine[]
}
type StatusNotification = {
  kind: 'status_change'
  order: Order
  oldStatus: string
  newStatus: string
}
type AdminNotification = NewOrderNotification | StatusNotification

const escapeHtml = (value: string) => value.replace(/[&<>]/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;',
}[character] ?? character))

const amount = (value: number) => new Intl.NumberFormat('en-EG', { maximumFractionDigits: 2 }).format(value)

function adminOrderUrl(number: string) {
  const path = `/admin/orders/${encodeURIComponent(number)}`
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  return siteUrl ? new URL(path, siteUrl).toString() : path
}

function statusLabel(value: string) {
  const known = statuses.find(status => status === value)
  return known ? statusLabels[known].ar : value
}

function addressLines(order: Order) {
  const parts = [order.city, order.address, order.landmark]
    .map(part => part?.trim() ?? '')
    .filter(Boolean)
  return parts.filter((part, index) => index === 0 || part !== parts[index - 1])
    .map(escapeHtml).join('\n')
}

function newOrderMessage({ order, items }: NewOrderNotification) {
  const itemLines = items.map(item =>
    `• ${escapeHtml(item.title.ar)} x${item.qty} - ${amount(item.unitPrice * item.qty)} ${SITE.currency}`)
  const payment = order.payment ? `\n💳 <b>الدفع:</b> ${escapeHtml(order.payment === 'cod' ? 'الدفع عند الاستلام' : order.payment)}` : ''
  const notes = order.notes?.trim() ? `\n📝 <b>ملاحظات:</b> ${escapeHtml(order.notes.trim())}` : ''
  const head = `🛒 <b>طلب جديد #${escapeHtml(order.number)}</b>

👤 <b>العميل:</b> ${escapeHtml(order.customerName)}
📱 <b>الهاتف:</b> ${escapeHtml(order.phone)}

📍 <b>العنوان:</b>
${addressLines(order)}${notes}

📦 <b>المنتجات:</b>`
  const tail = `💰 <b>الإجمالي:</b> ${amount(order.total)} ${SITE.currency}${payment}

🔗 <b>رابط الطلب:</b> ${escapeHtml(adminOrderUrl(order.number))}

<i>تم استلام الطلب من المتجر</i>`
  const render = (lines: string[]) => `${head}
${lines.join('\n')}

${tail}`
  const complete = render(itemLines)
  if (complete.length <= 4096) return complete

  for (let visible = items.length - 1; visible >= 0; visible--) {
    const omitted = items.length - visible
    const lines = [...itemLines.slice(0, visible), `… و${omitted} منتجات أخرى`]
    const truncated = render(lines)
    if (truncated.length <= 4096) return truncated
  }
  return render([`… و${items.length} منتجات أخرى`]).slice(0, 4096)
}

function statusChangeMessage({ order, oldStatus, newStatus }: StatusNotification) {
  return `🔄 <b>تحديث الطلب #${escapeHtml(order.number)}</b>
${escapeHtml(statusLabel(oldStatus))} ← ${escapeHtml(statusLabel(newStatus))}
👤 ${escapeHtml(order.customerName)}
💰 ${amount(order.total)} ${SITE.currency}
🔗 ${escapeHtml(adminOrderUrl(order.number))}`
}

export async function notifyAdminTelegram(notification: AdminNotification): Promise<void> {
  if (notification.kind === 'status_change' && notification.oldStatus === notification.newStatus) return

  const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID?.trim() || process.env.TELEGRAM_CHAT_ID?.trim()
  if (!token || !chatId) {
    const missing = [
      !token && 'TELEGRAM_BOT_TOKEN',
      !chatId && 'TELEGRAM_ADMIN_CHAT_ID (or TELEGRAM_CHAT_ID)',
    ].filter(Boolean)
    console.warn('Telegram admin notification skipped: missing ' + missing.join(' and '))
    return
  }

  try {
    const text = notification.kind === 'new_order' ? newOrderMessage(notification) : statusChangeMessage(notification)
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) console.warn('Telegram admin notification failed', response.status)
  } catch {
    console.warn('Telegram admin notification failed', 'no HTTP status')
  }
}
