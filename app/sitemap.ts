import type { MetadataRoute } from 'next'
import { demoCatalogEnabled } from '@/config/demo'
import { pathFor } from '@/lib/catalog/copy'
import { publicCatalog } from '@/server/modules/catalog/service'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.NEXT_PUBLIC_SITE_URL
  if (!origin || demoCatalogEnabled() || process.env.NEXT_PUBLIC_INDEXABLE !== 'true') return []
  const products = await publicCatalog()
  const paths = new Set(['/', '/products'])
  for (const product of products) {
    paths.add('/products/' + product.slug)
    paths.add('/departments/' + (product.departmentSlug ?? product.department))
    paths.add('/categories/' + (product.categorySlug ?? product.category))
    if (product.brand) paths.add('/brands/' + (product.brandSlug ?? product.brand))
    for (const goal of product.goals) paths.add('/goals/' + goal)
  }
  return [...paths].flatMap(path => {
    const en = new URL(pathFor('en', path), origin).href
    const ar = new URL(pathFor('ar', path), origin).href
    const alternates = { languages: { en, ar, 'x-default': en } }
    return [{ url: en, alternates }, { url: ar, alternates }]
  })
}
