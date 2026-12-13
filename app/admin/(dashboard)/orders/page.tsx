import Link from 'next/link'
import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { StoreIcon } from '@/components/store/icons'
import { adminCopy } from '@/components/admin/copy'
import { AdminQueryFilter, AdminRowActions, AdminRowLink } from '@/components/admin/table-ui'
import { OrderStatus } from '@/components/admin/order-status'
import { OrderSheet, OrderStatusMenu } from '@/components/admin/order-overlays'
import { AdminOrderDetail } from '@/components/admin/order-detail'
import { AdminLoading } from '@/components/admin/loading'
import { OrderNotificationPanel } from '@/components/admin/order-notifications'
import { Pagination } from '@/components/admin/pagination'
import { money } from '@/lib/catalog/copy'
import { statuses, statusLabels } from '@/lib/commerce'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { orderNumber, orderQuery } from '@/server/modules/commerce/schemas'
import { listOrders, orderPageSize } from '@/server/modules/commerce/service'

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const locale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].orders
  const ar = locale === 'ar'
  const format = new Intl.NumberFormat(ar ? 'ar-EG' : 'en-EG')
  const date = new Intl.DateTimeFormat(ar ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })
  const params = await searchParams
  const selected = typeof params.order === 'string' && orderNumber.test(params.order) ? params.order : undefined
  const parsed = orderQuery.safeParse(params)
  const options = parsed.success ? parsed.data : { page: 1 }
  const { items, total, statusCounts, page } = await listOrders(options)
  const { q, status, from, to, sort } = options
  const query = (target: number, state = status, detail?: string) => {
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (state) params.set('status', state)
    if (from) params.set('from', from)
    if (to) params.set('to', to)
    if (sort && sort !== 'newest') params.set('sort', sort)
    if (target > 1) params.set('page', String(target))
    if (detail) params.set('order', detail)
    return params.size ? '/admin/orders?' + params : '/admin/orders'
  }
  const activeFilters = [q, status, from, to, sort && sort !== 'newest'].filter(Boolean).length
  const resultPages = Math.max(1, Math.ceil(total / orderPageSize))
  const openOrder = ar ? 'عرض الطلب' : 'View order'
  const actions = ar ? 'الإجراءات' : 'Actions'
  const countTitle = ar ? 'الطلبات حسب الحالة' : 'Orders by status'
  return <div className="stack admin-orders">
    <header className="admin-page-heading"><div><h1>{copy.title}</h1><p>{copy.description}</p></div></header>
    <OrderNotificationPanel locale={locale} />
    <section className="commerce-status-counts" aria-label={countTitle}>
      <h2>{countTitle}</h2>
      <ul>{statuses.map(item => <li key={item}><Link href={query(1, item)} aria-current={status === item ? 'true' : undefined}>
        <OrderStatus status={item} locale={locale} /><strong>{format.format(statusCounts[item])}</strong>
      </Link></li>)}</ul>
    </section>
    <form id="admin-order-query" className="admin-table-toolbar" action="/admin/orders" key={JSON.stringify(options)}>
      <label className="admin-table-search" dir={ar ? 'rtl' : 'ltr'}>
        <StoreIcon name="search" />
        <span className="visually-hidden">{copy.numberNamePhone}</span>
        <input type="search" name="q" placeholder={copy.numberNamePhone} defaultValue={q} maxLength={100} dir="auto" />
      </label>
      <AdminQueryFilter label={ar ? 'تصفية' : 'Filter'} applyLabel={ar ? 'تطبيق' : 'Apply'} formId="admin-order-query"
        applied={{ status, from, to }}>
        <div className="admin-filter-fields">
          <label>{copy.status}<select form="admin-order-query" name="status" defaultValue={status ?? ''}><option value="">{copy.allStatuses}</option>
            {statuses.map(item => <option key={item} value={item}>{statusLabels[item][locale]}</option>)}
          </select></label>
          <label>{copy.from}<input form="admin-order-query" type="date" name="from" defaultValue={from} /></label>
          <label>{copy.through}<input form="admin-order-query" type="date" name="to" defaultValue={to} /></label>
        </div>
      </AdminQueryFilter>
      <AdminQueryFilter label={ar ? 'الترتيب' : 'Sort'} applyLabel={ar ? 'تطبيق' : 'Apply'} formId="admin-order-query"
        applied={{ sort: sort === 'newest' ? undefined : sort }} icon="swap">
        <div className="admin-filter-fields">
          <label>{ar ? 'الترتيب حسب' : 'Sort by'}<select form="admin-order-query" name="sort" defaultValue={sort ?? 'newest'}>
            <option value="newest">{ar ? 'الأحدث أولًا' : 'Newest first'}</option>
            <option value="oldest">{ar ? 'الأقدم أولًا' : 'Oldest first'}</option>
            <option value="total-high">{ar ? 'الأعلى إجماليًا' : 'Highest total'}</option>
            <option value="total-low">{ar ? 'الأقل إجماليًا' : 'Lowest total'}</option>
          </select></label>
        </div>
      </AdminQueryFilter>
      {(activeFilters > 0 || !parsed.success) && <Link className="q-button q-button--secondary" href="/admin/orders">{copy.clear}</Link>}
      <span className="admin-table-count" role="status">{format.format(total)} {total === 1 && !ar ? copy.order : copy.orders}</span>
    </form>
    {!parsed.success && <p className="error" role="alert">{copy.invalidFilters}</p>}
    <section className="stack admin-order-results" aria-label={copy.caption}>
      {items.length ? <div role="region" aria-label={copy.caption} tabIndex={0} className="panel scroll admin-table admin-orders-table">
        <table role="table"><caption>{copy.caption}</caption>
          <thead role="rowgroup"><tr role="row">
            {[ar ? 'رقم الطلب' : 'Order number', copy.customer, copy.placed, copy.status, copy.total, actions]
              .map(label => <th role="columnheader" key={label} scope="col">{label}</th>)}
          </tr></thead>
          <tbody role="rowgroup">{items.map(order => {
            const href = query(page, status, order.number)
            return <tr key={order.id} role="row">
              <th scope="row" role="rowheader"><Link href={href} scroll={false}><bdi>{order.number}</bdi></Link></th>
              <td role="cell" className="admin-order-customer" data-label={copy.customer}>
                <strong><bdi>{order.customerName}</bdi></strong><small><bdi>{order.phone}</bdi></small></td>
              <td role="cell" data-label={copy.placed}><time dateTime={order.createdAt.toISOString()}>{date.format(order.createdAt)}</time></td>
              <td role="cell" className="admin-order-status-cell"><OrderStatusMenu key={order.status} number={order.number} status={order.status} detailsHref={href} /></td>
              <td role="cell" className="admin-order-total" data-label={copy.total}><strong><bdi>{money(order.total, locale)}</bdi></strong></td>
              <td role="cell" className="admin-order-view"><AdminRowActions label={actions}><AdminRowLink icon="external-link" href={href}
                label={openOrder + ' ' + order.number} text={openOrder} scroll={false} /></AdminRowActions></td>
            </tr>
          })}</tbody>
        </table>
      </div> : <div className="panel admin-empty-list">
        <p>{activeFilters ? copy.empty : ar ? 'لا توجد طلبات حتى الآن.' : 'No orders yet.'}</p>
        {!!activeFilters && <Link href="/admin/orders">{copy.clear}</Link>}
      </div>}
      <Pagination page={page} pageCount={resultPages} previous={copy.previous} next={copy.next} label={copy.pages}
        previousHref={page > 1 ? query(page - 1) : undefined} nextHref={page < resultPages ? query(page + 1) : undefined} />
    </section>
    {selected && <OrderSheet key={selected} number={selected} closeHref={query(page)}>
      <Suspense fallback={<AdminLoading />}><AdminOrderDetail number={selected} locale={locale} sheet /></Suspense>
    </OrderSheet>}
  </div>
}
