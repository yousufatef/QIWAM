import type { commerceEmailOutbox, commerceOrderItems, commerceOrders } from '../../db/commerce-schema'

type EmailOrder = typeof commerceOrders.$inferSelect
type EmailLine = Pick<typeof commerceOrderItems.$inferSelect, 'sku' | 'title' | 'option' | 'unitPrice' | 'qty'>
export type EmailKind = typeof commerceEmailOutbox.$inferSelect['kind']
type OrderEmailInput = { kind: EmailKind; status?: EmailOrder['status'] | null; order: EmailOrder; items: EmailLine[] }
type EmailContent = { subject: string; text: string; html: string }

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character] ?? character))

const statusText: Record<EmailOrder['status'], { en: string; ar: string }> = {
  pending: { en: 'Received', ar: 'تم الاستلام' },
  confirmed: { en: 'Confirmed', ar: 'تم التأكيد' },
  shipped: { en: 'Shipped', ar: 'تم الشحن' },
  out_for_delivery: { en: 'Out for delivery', ar: 'خرج للتوصيل' },
  delivered: { en: 'Delivered', ar: 'تم التوصيل' },
  cancelled: { en: 'Cancelled', ar: 'تم الإلغاء' },
}

export function orderEmail(input: OrderEmailInput): EmailContent {
  const locale = input.order.locale
  const arabic = locale === 'ar'
  const direction = arabic ? 'rtl' : 'ltr'
  const money = new Intl.NumberFormat(arabic ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP', maximumFractionDigits: 0 })
  const title = arabic ? (input.kind === 'order_owner' ? 'طلب جديد في قوام' : input.kind === 'status_customer' ? 'تحديث حالة الطلب' : 'تم استلام طلبك')
    : (input.kind === 'order_owner' ? 'New Qawam order' : input.kind === 'status_customer' ? 'Order status update' : 'We received your order')
  const labels = arabic
    ? { order: 'رقم الطلب', customer: 'العميل', phone: 'الهاتف', address: 'العنوان', items: 'المنتجات', total: 'الإجمالي', status: 'الحالة', thanks: 'شكراً لاختيارك قوام.' }
    : { order: 'Order number', customer: 'Customer', phone: 'Phone', address: 'Address', items: 'Items', total: 'Total', status: 'Status', thanks: 'Thank you for choosing Qawam.' }
  const changedStatus = input.status ?? input.order.status
  const linesText = input.items.map(item => `${item.title[locale]} · ${item.option[locale]} · ${item.qty} × ${money.format(item.unitPrice)}`).join('\n')
  const details = input.kind === 'order_owner'
    ? `${labels.customer}: ${input.order.customerName}\n${labels.phone}: ${input.order.phone}\n${labels.address}: ${input.order.address}, ${input.order.city}\n${labels.items}:\n${linesText}\n${labels.total}: ${money.format(input.order.total)}`
    : input.kind === 'status_customer'
      ? `${labels.order}: ${input.order.number}\n${labels.status}: ${statusText[changedStatus][locale]}`
      : `${labels.order}: ${input.order.number}\n${labels.items}:\n${linesText}\n${labels.total}: ${money.format(input.order.total)}`
  const htmlLines = input.items.map(item => `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">${escapeHtml(item.title[locale])}<br><small>${escapeHtml(item.option[locale])} · ${escapeHtml(item.sku)}</small></td><td dir="ltr" style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:center">${item.qty}</td><td dir="ltr" style="padding:8px;border-bottom:1px solid #e5e7eb;text-align:end">${escapeHtml(money.format(item.unitPrice * item.qty))}</td></tr>`).join('')
  const content = input.kind === 'order_owner'
    ? `<p><strong>${escapeHtml(labels.customer)}:</strong> ${escapeHtml(input.order.customerName)}</p><p><strong>${escapeHtml(labels.phone)}:</strong> <bdi>${escapeHtml(input.order.phone)}</bdi></p><p><strong>${escapeHtml(labels.address)}:</strong> ${escapeHtml(`${input.order.address}, ${input.order.city}`)}</p><table role="presentation" style="width:100%;border-collapse:collapse"><tbody>${htmlLines}</tbody></table><p><strong>${escapeHtml(labels.total)}:</strong> ${escapeHtml(money.format(input.order.total))}</p>`
    : input.kind === 'status_customer'
      ? `<p>${escapeHtml(labels.order)}: <bdi>${escapeHtml(input.order.number)}</bdi></p><p><strong>${escapeHtml(labels.status)}:</strong> ${escapeHtml(statusText[changedStatus][locale])}</p>`
      : `<table role="presentation" style="width:100%;border-collapse:collapse"><caption style="text-align:start;padding:8px 0">${escapeHtml(labels.order)}: <bdi>${escapeHtml(input.order.number)}</bdi></caption><tbody>${htmlLines}</tbody></table><p><strong>${escapeHtml(labels.total)}:</strong> ${escapeHtml(money.format(input.order.total))}</p>`
  const text = `${title}\n\n${details}\n\n${labels.thanks}`
  const html = `<!doctype html><html lang="${locale}" dir="${direction}"><body style="margin:0;background:#f8f7f4;color:#1c261f;font-family:Arial,sans-serif;line-height:1.6"><table role="presentation" style="width:100%;padding:24px;background:#f8f7f4"><tr><td align="center"><table role="presentation" style="width:100%;max-width:600px;background:#fff;border:1px solid #e5e7eb;border-radius:12px"><tr><td style="padding:24px"><h1 style="margin:0 0 16px;color:#195c3d;font-size:22px">${escapeHtml(title)}</h1>${content}<p style="margin:24px 0 0">${escapeHtml(labels.thanks)}</p></td></tr></table></td></tr></table></body></html>`
  return { subject: `${title} · ${input.order.number}`, text, html }
}
