import { notFound } from 'next/navigation'
import { first, type Query } from '@/components/store/catalog'
import { ComparisonExperience } from '@/components/store/comparison-experience'
import { RestoreComparison } from '@/components/store/compare-controls'
import { compareChoices } from '@/lib/catalog/compare-selection'
import { storefrontLocale } from '@/lib/catalog/copy'
import { defaultVariant, localized } from '@/lib/catalog/rules'
import type { PublicProduct, Variant } from '@/lib/catalog/types'
import { listBrands, storefrontCatalog } from '@/server/modules/catalog/service'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: true } }

export default async function ComparePage({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<Query>
}) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const query = await searchParams
  const [products, brands] = await Promise.all([storefrontCatalog(), listBrands()])
  const a = products.find(product => product.slug === first(query.a))
  const b = products.find(product => product.slug === first(query.b))
  const selected: Array<{ product: PublicProduct; variant: Variant }> = []
  if (a) {
    const variant = defaultVariant(a.variants, first(query.aSku))
    if (variant) selected.push({ product: a, variant })
  }
  if (b && b.id !== a?.id) {
    const variant = defaultVariant(b.variants, first(query.bSku))
    if (variant) selected.push({ product: b, variant })
  }
  const brandNames: Record<string, string> = {}
  for (const brand of brands) brandNames[brand.slug] = localized(brand.name, locale)
  const initialProducts = selected.map(item => ({
    ...item, brandName: item.product.brand ? brandNames[item.product.brand] ?? '' : '',
  }))
  const initialDifferences = first(query.diff) === '1'
  const restore = initialProducts.length > 0 && initialProducts.every(item => !item.product.previewOnly)

  return <>
    {restore && <RestoreComparison a={initialProducts[0].product.slug} b={initialProducts[1]?.product.slug} />}
    <ComparisonExperience key={initialProducts.map(item => item.product.slug + ':' + item.variant.sku).join('|') + ':' + initialDifferences}
      locale={locale} initialProducts={initialProducts} choices={compareChoices(products, locale)}
      initialDifferences={initialDifferences} />
  </>
}
