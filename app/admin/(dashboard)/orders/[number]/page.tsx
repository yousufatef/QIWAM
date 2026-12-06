import { notFound } from 'next/navigation'
import { IconAction } from '@/components/store/icons'
import { OrderActions } from '@/components/admin/order-actions'
import { OrderSummary } from '@/components/store/order-summary'
import { statusLabels } from '@/lib/commerce'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { orderNumber } from '@/server/modules/commerce/schemas'
import { orderDetail } from '@/server/modules/commerce/service'
import { CatalogError } from '@/server/shared/errors'

const date = new Intl.DateTimeFormat('en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin()
  const { number } = await params
  if (!orderNumber.test(number)) notFound()
  const { order, items, events } = await orderDetail(number).catch((error: unknown) => {
    if (error instanceof CatalogError && error.status === 404) notFound()
    throw error
  })
  const summary = { ...order, lines: items.map(({ variantId, qty, sku, title, option, unitPrice, image }) =>
    ({ id: variantId, qty, sku, title, option, unitPrice, image })) }
  return <div className="stack">
    <IconAction icon="chevron-left" href="/admin/orders" label="Back to orders" text="Orders" tooltip={false}
      variant="quiet" className="admin-back icon-action--previous" />
    <div className="admin-page-heading"><div><h1>{number}</h1>
      <p>{date.format(order.createdAt)} · Cash on delivery</p></div>
      <span className="admin-chip">{statusLabels[order.status].en}</span></div>
    <div className="commerce-grid">
      <section className="panel"><h2>Customer and delivery</h2>
        <dl className="order-summary-totals">
          <div><dt>Name</dt><dd><bdi>{order.customerName}</bdi></dd></div>
          <div><dt>Mobile</dt><dd><bdi>{order.phone}</bdi></dd></div>
          {order.email && <div><dt>Email</dt><dd><bdi>{order.email}</bdi></dd></div>}
          <div><dt>Address</dt><dd><bdi>{order.address}, {order.city}, {order.zoneName.en}</bdi></dd></div>
          {order.landmark && <div><dt>Landmark</dt><dd><bdi>{order.landmark}</bdi></dd></div>}
          {order.notes && <div><dt>Delivery notes</dt><dd><bdi>{order.notes}</bdi></dd></div>}
          <div><dt>Quoted delivery window</dt><dd>{order.daysMin}–{order.daysMax} days</dd></div>
        </dl>
      </section>
      <section className="panel"><h2>Order snapshot</h2><OrderSummary locale="en" order={summary} />
        {order.promoCode && <p>Promotion <bdi>{order.promoCode}</bdi></p>}</section>
    </div>
    <OrderActions key={String(order.updatedAt.getTime()) + order.status} number={number} status={order.status} courier={order.courier}
      courierReference={order.courierReference} fulfillmentNote={order.fulfillmentNote} />
    <section className="panel scroll admin-table" tabIndex={0} role="region" aria-label="Inventory impact">
      <table><caption>Inventory impact</caption><thead><tr><th scope="col">SKU</th><th scope="col">Ordered</th>
        <th scope="col">Deducted</th><th scope="col">Restored</th></tr></thead>
        <tbody>{items.map(item => <tr key={item.id}><th scope="row"><bdi>{item.sku}</bdi></th>
          <td>{item.qty}</td><td>{item.deducted}</td><td>{item.restored}</td></tr>)}</tbody></table>
    </section>
    {order.status === 'cancelled' && items.some(item => item.deducted > item.restored) &&
      <p className="admin-note">Some units were not added back because the SKU was configured with unlimited stock at cancellation.</p>}
    <section className="panel"><h2>Status history</h2>
      <ol className="order-timeline">{events.map(event => <li key={event.id}>
        <div><strong>{statusLabels[event.status].en}</strong>{event.note && <p><bdi>{event.note}</bdi></p>}</div>
        <time dateTime={event.at.toISOString()}>{date.format(event.at)}</time>
      </li>)}</ol>
    </section>
  </div>
}
