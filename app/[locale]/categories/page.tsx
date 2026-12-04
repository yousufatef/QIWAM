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
  return catalogMetadata(locale, '/categories', ui.categories[locale])
}

export default async function CategoriesPage({ params, searchParams }: Props) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <CatalogDirectory locale={locale} kind="categories" query={await searchParams} />
}
