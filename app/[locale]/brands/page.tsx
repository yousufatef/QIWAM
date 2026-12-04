import { notFound } from 'next/navigation'
import { CatalogDirectory } from '@/components/store/catalog-directory'
import { storefrontLocale, ui } from '@/lib/catalog/copy'
import type { Query } from '@/lib/catalog/listing'
import { catalogMetadata } from '@/lib/catalog/metadata'

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<Query> }

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return catalogMetadata(locale, '/brands', ui.brands[locale])
}

export default async function BrandsPage({ params, searchParams }: Props) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <CatalogDirectory locale={locale} kind="brands" query={await searchParams} />
}
