'use client'

import { useState } from 'react'
import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { Pagination } from './pagination'
import { useAdminCopy, useAdminLocale } from './navigation'

type DashboardProduct = { slug: string; title: { en: string; ar: string }; category: { en: string; ar: string }; variants: number; active: boolean }
export function DashboardOverview({ products, published, variants, departments, categories, brands, wellnessProducts, recentProducts }: {
  products: number; published: number; variants: number; departments: number; categories: number; brands: number; wellnessProducts: number;
  recentProducts: DashboardProduct[];
}) {
  const copy = useAdminCopy().dashboard
  const locale = useAdminLocale()
  const [page, setPage] = useState(1)
  const pageSize = 8
  const pageCount = Math.max(1, Math.ceil(recentProducts.length / pageSize))
  const pageProducts = recentProducts.slice((page - 1) * pageSize, page * pageSize)
  const metrics = [
    { label: copy.productRecords, count: products, detail: `${published} ${copy.published} · ${products - published} ${copy.draft}`, href: '/admin/products' },
    { label: copy.variantRecords, count: variants, detail: copy.inventory, href: '/admin/inventory' },
    { label: copy.departmentCount, count: departments, detail: `${categories} ${copy.categoryCount}`, href: '/admin/departments' },
    { label: copy.brands, count: brands, detail: copy.brandManagement, href: '/admin/brands' },
  ]
  const wellnessDescription = copy.wellnessCount.replace('{count}', new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(wellnessProducts))
  return <div className="stack">
    <div className="admin-page-heading"><div><h1>{copy.title}</h1><p>{copy.intro}</p></div>
      <IconAction icon="add" label={copy.newProduct} text={copy.newProduct} tooltip={false} variant="primary" href="/admin/products/create/new" />
    </div>
    <div className="admin-metrics">{metrics.map(metric => <Link key={metric.href} href={metric.href} className="panel admin-metric">
      <span>{metric.label}</span><strong>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(metric.count)}</strong><small>{metric.detail}</small>
    </Link>)}</div>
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
        <div className="admin-table" role="region" tabIndex={0} aria-label={copy.recentProducts}>
          <table>
            <caption className="visually-hidden">{copy.recentProducts}</caption>
            <thead><tr><th scope="col">{copy.product}</th><th scope="col">{copy.category}</th><th scope="col">{copy.variantCount}</th><th scope="col">{copy.status}</th><th scope="col">{copy.action}</th></tr></thead>
            <tbody>{pageProducts.map(item => <tr key={item.slug}>
              <th scope="row">{item.title[locale] || item.slug}</th><td>{item.category[locale]}</td>
              <td>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(item.variants)}</td>
              <td><span className={'admin-chip ' + (item.active ? 'admin-chip-active' : '')}>{item.active ? copy.published : copy.draft}</span></td>
              <td><IconAction icon="edit" href={'/admin/products/' + encodeURIComponent(item.slug)} label={copy.edit + ' ' + item.title[locale]}
                text={copy.edit} tooltip={false} variant="quiet" /></td>
            </tr>)}</tbody>
          </table>
        </div>
        <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />
      </>}
    </section>
  </div>
}
