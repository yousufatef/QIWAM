import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { money } from '@/lib/catalog/copy'
import { egyptPhone, statuses, statusLabels } from '@/lib/commerce'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { orderQuery } from '@/server/modules/commerce/schemas'
import { listOrders, orderPageSize } from '@/server/modules/commerce/service'
import { cookies } from 'next/headers'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'

export default async function OrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin()
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].orders
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })
  const parsed = orderQuery.safeParse(await searchParams)
  const options = parsed.success ? parsed.data : { page: 1 }
  const { items, total, statusCounts } = await listOrders(options)
  const { q, status, from, to, page } = options
  const link = (target: number) => '/admin/orders?' + new URLSearchParams({
    ...(q ? { q } : {}), ...(status ? { status } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}), page: String(target),
  })
  return <div className="stack">
    <div className="admin-page-heading"><div><h1>{copy.title}</h1><p>{copy.description}</p></div></div>
    <section className="commerce-status-counts" aria-label={copy.title}>
      <h2>{locale === 'ar' ? 'الطلبات حسب الحالة' : 'Orders by status'}</h2>
      <ul>{statuses.map(item => <li key={item}><span>{statusLabels[item][locale]}</span><strong>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(statusCounts[item])}</strong></li>)}</ul>
    </section>
    <form className="panel controls">
      <label>{copy.numberNamePhone}<input type="search" name="q" defaultValue={q} maxLength={100} /></label>
      <label>{copy.status}<select name="status" defaultValue={status ?? ''}><option value="">{copy.allStatuses}</option>
        {statuses.map(item => <option key={item} value={item}>{statusLabels[item][locale]}</option>)}</select></label>
      <label>{copy.from}<input type="date" name="from" defaultValue={from} /></label>
      <label>{copy.through}<input type="date" name="to" defaultValue={to} /></label>
      <IconAction icon="filter" label={copy.filter} text={copy.filter} tooltip={false} variant="primary" type="submit" />
      <Link href="/admin/orders">{copy.clear}</Link>
    </form>
    {!parsed.success && <p role="alert">{copy.invalidFilters}</p>}
    <p role="status">{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(total)} {total === 1 && locale === 'en' ? copy.order : copy.orders}</p>
    {items.length ? <div role="region" aria-label={copy.title} tabIndex={0} className="panel scroll admin-table">
      <table><caption>{copy.caption}</caption>
        <thead><tr>{[copy.order, copy.customer, copy.placed, copy.status, copy.total].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{items.map(order => <tr key={order.id}>
          <th scope="row"><Link href={'/admin/orders/' + order.number}>{order.number}</Link></th>
          <td><bdi>{order.customerName}</bdi><br /><small>{egyptPhone(order.phone)}</small></td><td>{date.format(order.createdAt)}</td>
          <td><span className="admin-chip">{statusLabels[order.status][locale]}</span></td><td>{money(order.total, locale)}</td>
        </tr>)}</tbody>
      </table>
    </div> : <p className="panel">{copy.empty}</p>}
    {total > orderPageSize && <nav aria-label={copy.pages}>
      {page > 1 && <IconAction icon="chevron-left" href={link(page - 1)} label={copy.previous + ' ' + copy.orders} text={copy.previous}
        tooltip={false} variant="quiet" className="icon-action--previous" />}
      {page * orderPageSize < total && <IconAction icon="chevron-right" href={link(page + 1)} label={copy.next + ' ' + copy.orders} text={copy.next}
        tooltip={false} variant="quiet" className="icon-action--next" />}
    </nav>}
  </div>
}
