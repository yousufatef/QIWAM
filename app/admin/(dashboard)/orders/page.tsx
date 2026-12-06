import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { money } from '@/lib/catalog/copy'
import { egyptPhone, statuses, statusLabels } from '@/lib/commerce'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { orderQuery } from '@/server/modules/commerce/schemas'
import { listOrders, orderPageSize } from '@/server/modules/commerce/service'

const date = new Intl.DateTimeFormat('en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const parsed = orderQuery.safeParse(await searchParams)
  const options = parsed.success ? parsed.data : { page: 1 }
  const { items, total } = await listOrders(options)
  const { q, status, from, to, page } = options
  const link = (target: number) => '/admin/orders?' + new URLSearchParams({
    ...(q ? { q } : {}), ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), page: String(target),
  })
  return <div className="stack">
    <div className="admin-page-heading"><div><h1>Orders</h1><p>Search COD orders and manage fulfillment.</p></div></div>
    <form className="panel controls">
      <label>Number, name or phone<input type="search" name="q" defaultValue={q} maxLength={100} /></label>
      <label>Status<select name="status" defaultValue={status ?? ''}><option value="">All statuses</option>
        {statuses.map(item => <option key={item} value={item}>{statusLabels[item].en}</option>)}</select></label>
      <label>From (Cairo time)<input type="date" name="from" defaultValue={from} /></label>
      <label>Through (Cairo time)<input type="date" name="to" defaultValue={to} /></label>
      <IconAction icon="filter" label="Filter orders" text="Filter orders" tooltip={false} variant="primary" type="submit" />
      <Link href="/admin/orders">Clear filters</Link>
    </form>
    {!parsed.success && <p role="alert">Some filters were invalid. Showing all orders.</p>}
    <p role="status">{total} {total === 1 ? 'order' : 'orders'}</p>
    {items.length ? <div role="region" aria-label="Orders" tabIndex={0} className="panel scroll admin-table">
      <table><caption>Cash on delivery orders</caption>
        <thead><tr>{['Order', 'Customer', 'Placed', 'Status', 'Total'].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{items.map(order => <tr key={order.id}>
          <th scope="row"><Link href={'/admin/orders/' + order.number}>{order.number}</Link></th>
          <td><bdi>{order.customerName}</bdi><br /><small>{egyptPhone(order.phone)}</small></td><td>{date.format(order.createdAt)}</td>
          <td><span className="admin-chip">{statusLabels[order.status].en}</span></td><td>{money(order.total, 'en')}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="panel">No orders match these filters.</p>}
    {total > orderPageSize && <nav aria-label="Order pages">
      {page > 1 && <IconAction icon="chevron-left" href={link(page - 1)} label="Previous orders page" text="Previous"
        tooltip={false} variant="quiet" className="icon-action--previous" />}
      {page * orderPageSize < total && <IconAction icon="chevron-right" href={link(page + 1)} label="Next orders page" text="Next"
        tooltip={false} variant="quiet" className="icon-action--next" />}
    </nav>}
  </div>
}
