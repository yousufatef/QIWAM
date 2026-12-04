import { notFound } from 'next/navigation'
import { cache } from 'react'
import { Catalog, type Query } from '@/components/store/catalog'
import { goals } from '@/config/catalog'
import { listPublicBrands, taxonomy } from '@/server/modules/catalog/service'
import { storefrontLocale } from '@/lib/catalog/copy'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { localized } from '@/lib/catalog/rules'
import { activeCatalogTaxonomy } from '@/lib/catalog/listing'
import type { Copy } from '@/lib/catalog/types'

export const dynamic = 'force-dynamic'

const collectionLabel = cache(async (section: string, slug: string): Promise<Copy | undefined> => {
  if (section === 'brands') return (await listPublicBrands()).find(brand => brand.slug === slug)?.name
  if (section === 'categories' || section === 'departments') {
    return activeCatalogTaxonomy(await taxonomy())[section].find(record => record.code === slug)?.label
  }
  if (section === 'goals' && Object.hasOwn(goals, slug)) return goals[slug]
})

export async function generateMetadata({ params }: { params: Promise<{ locale: string; section: string; slug: string }> }) {
  const { locale: segment, section, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) return {}
  const label = await collectionLabel(section, slug)
  if (!label) return {}
  return catalogMetadata(locale, '/' + section + '/' + slug, localized(label, locale))
}

export default async function SectionPage({ params, searchParams }: { params: Promise<{ locale: string; section: string; slug: string }>; searchParams: Promise<Query> }) {
  const { locale: segment, section, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) notFound()
  if (!await collectionLabel(section, slug)) notFound()
  return <Catalog locale={locale} section={section} slug={slug} query={await searchParams} />
}
