import { notFound } from 'next/navigation'
import { Catalog, type Query } from '@/components/store/catalog'
import { storefrontLocale, ui } from '@/lib/catalog/copy'
import { catalogMetadata } from '@/lib/catalog/metadata'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) return {}
  return catalogMetadata(locale, '/products', ui.catalog[locale])
}

export default async function Products({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Query> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <Catalog locale={locale} query={await searchParams} />
}
