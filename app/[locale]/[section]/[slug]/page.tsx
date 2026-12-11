import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { Catalog, type Query } from '@/components/store/catalog'
import { goals } from '@/config/catalog'
import { listPublicBrands, taxonomy } from '@/server/modules/catalog/service'
import { pathFor, storefrontLocale } from '@/lib/catalog/copy'
import { slugRecords } from '@/server/modules/catalog/definitions'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { localized } from '@/lib/catalog/rules'
import { activeCatalogTaxonomy } from '@/lib/catalog/listing'
import type { Copy } from '@/lib/catalog/types'

export const dynamic = 'force-dynamic'

const collection = cache(async (section: string, slug: string): Promise<{ code: string; slug: string; label: Copy } | undefined> => {
  if (section === 'brands') {
    const [brands, slugs] = await Promise.all([listPublicBrands(), slugRecords()])
    const code = slugs.find(row => row.kind === 'brand' && row.slug === slug)?.code ?? slug
    const brand = brands.find(row => row.slug === code)
    return brand && { code, slug: brand.publicSlug, label: brand.name }
  }
  if (section === 'categories' || section === 'departments') {
    const [tree, slugs] = await Promise.all([taxonomy(), slugRecords()])
    const kind = section === 'categories' ? 'category' : 'department'
    const code = slugs.find(row => row.kind === kind && row.slug === slug)?.code ?? slug
    const row = activeCatalogTaxonomy(tree)[section].find(record => record.code === code)
    return row && { code, slug: row.slug ?? code, label: row.label }
  }
  if (section === 'goals' && Object.hasOwn(goals, slug)) return { code: slug, slug, label: goals[slug] }
})

export async function generateMetadata({ params }: { params: Promise<{ locale: string; section: string; slug: string }> }) {
  const { locale: segment, section, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) return {}
  const row = await collection(section, slug)
  if (!row) return {}
  return catalogMetadata(locale, '/' + section + '/' + row.slug, localized(row.label, locale))
}

export default async function SectionPage({ params, searchParams }: { params: Promise<{ locale: string; section: string; slug: string }>; searchParams: Promise<Query> }) {
  const { locale: segment, section, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) notFound()
  const row = await collection(section, slug)
  if (!row) notFound()
  const query = await searchParams
  if (row.slug !== slug) {
    const params = new URLSearchParams()
    for (const [key, values] of Object.entries(query)) {
      for (const value of typeof values === 'string' ? [values] : values ?? []) params.append(key, value)
    }
    permanentRedirect(pathFor(locale, '/' + section + '/' + row.slug) + (params.size ? '?' + params.toString() : ''))
  }
  return <Catalog locale={locale} section={section} slug={row.code} canonical={row.slug} query={query} />
}
