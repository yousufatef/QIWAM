import { DashboardOverview } from '@/components/admin/dashboard-overview'
import { adminCatalog, listBrands, taxonomy } from '@/server/modules/catalog/service'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { wellness } from '@/lib/catalog/rules'
import { categories } from '@/config/catalog'
import { catalogContext } from '@/server/modules/catalog/definitions'

export default async function AdminPage() {
  await requireAdmin()
  const [items, brands, tree, context] = await Promise.all([adminCatalog(), listBrands(), taxonomy(), catalogContext()])
  const products = items.map(item => item.product)
  const recentProducts = [...products].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(product => ({
    slug: product.slug, title: product.title,
    category: tree.find(item => item.kind === 'category' && item.code === product.category)?.label ?? categories[product.category]?.label ?? { en: product.category, ar: product.category },
    variants: product.variants.length, active: product.active,
  }))
  const published = products.filter(product => product.active).length
  const wellnessProductCount = products.filter(product => wellness(product, context)).length
  return <DashboardOverview products={products.length} published={published}
    variants={products.flatMap(product => product.variants).length}
    departments={tree.filter(item => item.kind === 'department').length}
    categories={tree.filter(item => item.kind === 'category').length}
    brands={brands.length} wellnessProducts={wellnessProductCount} recentProducts={recentProducts} />
}
