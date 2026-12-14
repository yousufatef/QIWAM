import { notFound } from 'next/navigation'
import { IconAction } from '@/components/store/icons'
import { OrderStatus } from '@/components/admin/order-status'
import { OrderActions } from '@/components/admin/order-actions'
import { OrderSummary } from '@/components/store/order-summary'
import { statusLabels } from '@/lib/commerce'
import { orderDetail } from '@/server/modules/commerce/service'
import { CatalogError } from '@/server/shared/errors'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'
import { localized } from '@/lib/catalog/rules'
import { PrintInvoice } from '@/components/admin/print-invoice'
import { OrderWorkspace } from '@/components/admin/order-workspace'

export async function AdminOrderDetail({ number, locale, sheet = false }: { number: string; locale: AdminLocale; sheet?: boolean }) {
  const copy = adminCopy[locale].orderDetail
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })
  const detail = await orderDetail(number).catch((error: unknown) => {
    if (error instanceof CatalogError && error.status === 404) return undefined
    throw error
  })
  if (!detail) {
    if (!sheet) notFound()
    return <p role="status">{locale === 'ar' ? 'لم يتم العثور على الطلب.' : 'Order not found.'}</p>
  }
  const { order, items, events } = detail
  if (sheet) return <OrderWorkspace order={order} items={items} events={events} locale={locale} />
  const summary = { ...order, lines: items.map(({ variantId, qty, sku, title, option, unitPrice, image }) =>
    ({ id: variantId, qty, sku, title, option, unitPrice, image })) }
  return <div className="stack admin-order-page">
    <div className="admin-order-toolbar">
      {!sheet && <IconAction icon="chevron-left" href="/admin/orders" label={copy.back} text={copy.back} tooltip={false}
        variant="quiet" className="admin-back icon-action--previous" />}
      <PrintInvoice label={locale === 'ar' ? 'طباعة الفاتورة' : 'Print invoice'} />
    </div>
    <section className="admin-order-invoice stack">
    <header className="admin-page-heading admin-order-heading"><div>{sheet ? <h2 className="admin-invoice-number"><bdi>{number}</bdi></h2> : <h1><bdi>{number}</bdi></h1>}
      <p><time dateTime={order.createdAt.toISOString()}>{date.format(order.createdAt)}</time> · {copy.cod}</p></div>
      <OrderStatus status={order.status} locale={locale} /></header>
    <div className="commerce-grid admin-order-overview">
      <section className="panel"><h2>{copy.customerDelivery}</h2>
        <dl className="order-summary-totals">
          <div><dt>{copy.name}</dt><dd><bdi>{order.customerName}</bdi></dd></div>
          <div><dt>{copy.phone}</dt><dd><a href={'tel:' + order.phone}><bdi>{order.phone}</bdi></a></dd></div>
          {order.email && <div><dt>{copy.email}</dt><dd><bdi>{order.email}</bdi></dd></div>}
          <div><dt>{copy.address}</dt><dd><bdi>{order.address}, {order.city}, {localized(order.zoneName, locale)}</bdi></dd></div>
          {order.landmark && <div><dt>{copy.landmark}</dt><dd><bdi>{order.landmark}</bdi></dd></div>}
          {order.notes && <div><dt>{copy.deliveryNotes}</dt><dd><bdi>{order.notes}</bdi></dd></div>}
          <div><dt>{copy.window}</dt><dd>{order.daysMin}–{order.daysMax} {copy.days}</dd></div>
        </dl>
      </section>
      <section className="panel"><h2>{copy.snapshot}</h2><OrderSummary locale={locale} order={summary} showItemImages />
        {order.promoCode && <p>{copy.promotion} <bdi>{order.promoCode}</bdi></p>}</section>
    </div>
    </section>
    <OrderActions number={number} status={order.status} courier={order.courier}
      courierReference={order.courierReference} fulfillmentNote={order.fulfillmentNote} sheet={sheet} />
    <aside className="panel stack order-handoff-checks">
      <h2>{locale === 'ar' ? 'قائمة تسليم الشحنة والمرتجعات' : 'Courier and returns handoff checks'}</h2>
      <ul>
        <li>{locale === 'ar' ? 'راجع بيانات الاتصال والعنوان وملاحظات التوصيل قبل التسليم.' : 'Review contact details, address, and delivery notes before handoff.'}</li>
        <li>{locale === 'ar' ? 'سجّل شركة الشحن والمرجع الظاهر للعميل قبل تحويل الطلب إلى مشحون.' : 'Record the courier and customer-visible reference before marking the order shipped.'}</li>
        <li>{locale === 'ar' ? 'عند إلغاء طلب خرج للشحن، أكّد عودة المنتجات فعلياً.' : 'When cancelling a dispatched order, confirm the items physically returned.'}</li>
        <li>{locale === 'ar' ? 'استخدم ملاحظات التنفيذ الخاصة لسياق الدعم، وسجل الحالة يحتفظ بالتغييرات.' : 'Use private fulfillment notes for support context; status history records changes.'}</li>
      </ul>
    </aside>
    <section className="panel scroll admin-table" tabIndex={0} role="region" aria-label={copy.inventoryImpact}>
      <table><caption>{copy.inventoryImpact}</caption><thead><tr><th scope="col">{copy.sku}</th><th scope="col">{copy.ordered}</th>
        <th scope="col">{copy.deducted}</th><th scope="col">{copy.restored}</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}><th scope="row"><bdi>{item.sku}</bdi></th>
          <td>{item.qty}</td><td>{item.deducted}</td><td>{item.restored}</td></tr>)}</tbody></table>
    </section>
    {order.status === 'cancelled' && items.some(item => item.deducted > item.restored) &&
      <p className="admin-note">{copy.unlimitedNotice}</p>}
    <section className="panel"><h2>{copy.history}</h2>
      <ol className="order-timeline">{events.map(event => <li key={event.id}>
        <div><strong>{statusLabels[event.status][locale]}</strong>{event.note && <p><bdi>{event.note}</bdi></p>}</div>
        <time dateTime={event.at.toISOString()}>{date.format(event.at)}</time>
      </li>)}</ol>
    </section>
  </div>
}
