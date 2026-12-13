'use client'

import { useState } from 'react'
import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { Pagination } from './pagination'
import { AdminRowActions, AdminRowLink, AdminTableFilter, AdminTableSearch, type AdminFilterValues } from './table-ui'
import { useAdminCopy, useAdminLocale, useAdminText } from './navigation'
import { OrderNotificationPanel } from './order-notifications'

type DashboardProduct = { slug: string; title: { en: string; ar: string }; category: { en: string; ar: string }; variants: number; active: boolean }
export function DashboardOverview({ products, published, variants, departments, categories, brands, wellnessProducts, recentProducts }: {
  products: number; published: number; variants: number; departments: number; categories: number; brands: number; wellnessProducts: number;
  recentProducts: DashboardProduct[];
}) {
  const copy = useAdminCopy().dashboard
  const recordsCopy = useAdminCopy().records
  const locale = useAdminLocale()
  const tr = useAdminText()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<AdminFilterValues>({})
  const [page, setPage] = useState(1)
  const pageSize = 8
  const search = query.trim().toLocaleLowerCase()
  const filteredProducts = recentProducts.filter(item =>
    (!filters.status?.length || filters.status.includes(item.active ? 'published' : 'draft')) &&
    [item.title.en, item.title.ar, item.category.en, item.category.ar, item.slug]
      .some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredProducts.length / pageSize))
  const pageProducts = filteredProducts.slice((page - 1) * pageSize, page * pageSize)
  const metrics = [
    { label: copy.productRecords, count: products, detail: `${published} ${copy.published} · ${products - published} ${copy.draft}`, href: '/admin/products' },
    { label: copy.variantRecords, count: variants, detail: copy.productsVariants, href: '/admin/products' },
    { label: copy.departmentCount, count: departments, detail: `${categories} ${copy.categoryCount}`, href: '/admin/departments' },
    { label: copy.brands, count: brands, detail: copy.brandManagement, href: '/admin/brands' },
  ]
  const wellnessDescription = copy.wellnessCount.replace('{count}', new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(wellnessProducts))
  return <div className="stack admin-dashboard-overview">
    <div className="admin-page-heading"><div><h1>{copy.title}</h1><p>{copy.intro}</p></div>
      <IconAction icon="add" label={copy.newProduct} text={copy.newProduct} tooltip={false} variant="primary" href="/admin/products/create/new" />
    </div>
    <div className="admin-metrics">{metrics.map(metric => <Link key={metric.label} href={metric.href} className="panel admin-metric">
      <span>{metric.label}</span><strong>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(metric.count)}</strong><small>{metric.detail}</small>
    </Link>)}</div>
    <OrderNotificationPanel locale={locale} />
    <section className="panel admin-overview">
      <h2>{copy.workflows}</h2>
      <div className="admin-workflows">
        <Link href="/admin/products"><strong>{copy.productsVariants}</strong><span>{copy.productsDescription}</span></Link>
        <Link href="/admin/verification"><strong>{copy.verification}</strong><span>{wellnessDescription}</span></Link>
      </div>
    </section>
    <section className="panel admin-dashboard-list">
      <header><h2>{copy.recentProducts}</h2><span className="muted">{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(products)}</span></header>
      {recentProducts.length === 0 ? <p role="status">{copy.noRecentProducts}</p> : <>
        <div className="admin-table-toolbar">
          <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
            onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
          <AdminTableFilter label={tr('Filter')} applyLabel={tr('Apply')} values={filters}
            groups={[{ key: 'status', label: recordsCopy.publicationStatus, options: [
              { value: 'published', label: recordsCopy.published }, { value: 'draft', label: recordsCopy.draft }] }]}
            onChange={value => { setFilters(value); setPage(1) }} />
          <span className="admin-table-count">{new Intl.NumberFormat(locale).format(filteredProducts.length)}</span>
        </div>
        {filteredProducts.length === 0 ? <p className="panel" role="status">{recordsCopy.noMatches}</p> : <>
        <div className="admin-table" role="region" tabIndex={0} aria-label={copy.recentProducts}>
          <table>
            <caption className="visually-hidden">{copy.recentProducts}</caption>
            <thead><tr><th scope="col">{copy.product}</th><th scope="col">{copy.category}</th><th scope="col">{copy.variantCount}</th><th scope="col">{copy.status}</th><th scope="col">{tr('More')}</th></tr></thead>
            <tbody>{pageProducts.map(item => <tr key={item.slug}>
              <th scope="row">{item.title[locale] || item.slug}</th><td>{item.category[locale]}</td>
              <td>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(item.variants)}</td>
              <td><span className={'admin-chip ' + (item.active ? 'admin-chip-active' : '')}>{item.active ? copy.published : copy.draft}</span></td>
              <td><AdminRowActions label={tr('More actions')}>
                <AdminRowLink icon="edit" href={'/admin/products/' + encodeURIComponent(item.slug)} label={copy.edit + ' ' + item.title[locale]}
                  text={copy.edit} />
              </AdminRowActions></td>
            </tr>)}</tbody>
          </table>
        </div>
        <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />
        </>}
      </>}
    </section>
  </div>
}
