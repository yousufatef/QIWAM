'use client'

import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { useAdminCopy, useAdminLocale } from './navigation'

export function DashboardOverview({ products, published, variants, departments, categories, brands, wellnessProducts }: {
  products: number; published: number; variants: number; departments: number; categories: number; brands: number; wellnessProducts: number
}) {
  const copy = useAdminCopy().dashboard
  const locale = useAdminLocale()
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
  </div>
}
