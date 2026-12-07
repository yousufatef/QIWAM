import Link from 'next/link'
import { IconAction } from '@/components/store/icons'
import { adminCatalog, listBrands, taxonomy } from '@/server/modules/catalog/service'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { wellness } from '@/lib/catalog/rules'

export default async function AdminPage() {
  await requireAdmin()
  const [items, brands, tree] = await Promise.all([adminCatalog(), listBrands(), taxonomy()])
  const products = items.map(item => item.product)
  const published = products.filter(product => product.active).length
  const wellnessProductCount = products.filter(wellness).length
  const metrics = [
    { label: 'Product records', count: products.length, detail: `${published} published · ${products.length - published} in draft`, href: '/admin/products' },
    { label: 'Variant records', count: products.flatMap(product => product.variants).length, detail: 'Open inventory and pricing', href: '/admin/inventory' },
    { label: 'Departments', count: tree.filter(item => item.kind === 'department').length, detail: `${tree.filter(item => item.kind === 'category').length} categories`, href: '/admin/departments' },
    { label: 'Brands', count: brands.length, detail: 'Open brand management', href: '/admin/brands' },
  ]
  return <div className="stack">
    <div className="admin-page-heading"><div><h1>Catalog overview</h1><p>Manage the products, content, and SKU records that support your storefront.</p></div>
      <IconAction icon="add" label="New product" text="New product" tooltip={false} variant="primary" href="/admin/products/create/new" />
    </div>
    <div className="admin-metrics">{metrics.map(metric => <Link key={metric.href} href={metric.href} className="panel admin-metric">
      <span>{metric.label}</span><strong>{metric.count}</strong><small>{metric.detail}</small>
    </Link>)}</div>
    <section className="panel admin-overview">
      <h2>Catalog workflows</h2>
      <div className="admin-workflows">
        <Link href="/admin/products"><strong>Products and variants</strong><span>Create and manage products, SKUs, prices, stock, and publication status.</span></Link>
        <Link href="/admin/verification"><strong>Health & Wellness verification</strong><span>Product records in this department: {wellnessProductCount}. Open the evidence queue.</span></Link>
      </div>
    </section>
  </div>
}
