import { notFound } from 'next/navigation'
import { Catalog, type Query } from '@/components/store/catalog'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { storefrontLocale, ui } from '@/lib/catalog/copy'

export const dynamic = 'force-dynamic'
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) return {}
  return catalogMetadata(locale, '/offers', ui.offers[locale])
}
export default async function Offers({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Query> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <Catalog locale={locale} query={await searchParams} section="offers" />
}
