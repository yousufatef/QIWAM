import { notFound } from 'next/navigation'
import { Catalog, type Query } from '@/components/store/catalog'
import { goals } from '@/config/catalog'
import { listBrands, taxonomy } from '@/server/modules/catalog/service'
import { storefrontLocale } from '@/lib/catalog/copy'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { localized } from '@/lib/catalog/rules'
import type { Copy } from '@/lib/catalog/types'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ locale: string; section: string; slug: string }> }) {
  const { locale: segment, section, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) return {}
  const label: Copy | undefined = section === 'brands' ? (await listBrands()).find(brand => brand.slug === slug)?.name :
    section === 'categories' || section === 'departments' ? (await taxonomy()).find(record =>
      record.active && record.code === slug && record.kind === (section === 'categories' ? 'category' : 'department'))?.label :
    section === 'goals' ? goals[slug] : undefined
  if (!label) return {}
  return catalogMetadata(locale, '/' + section + '/' + slug, localized(label, locale))
}

export default async function SectionPage({ params, searchParams }: { params: Promise<{ locale: string; section: string; slug: string }>; searchParams: Promise<Query> }) {
  const { locale: segment, section, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) notFound()
  let valid = false
  if (section === 'brands') valid = (await listBrands()).some(brand => brand.slug === slug)
  if (section === 'goals') valid = Object.hasOwn(goals, slug)
  if (section === 'categories' || section === 'departments') {
    const tree = await taxonomy()
    const record = tree.find(item => item.active && item.code === slug && item.kind === (section === 'categories' ? 'category' : 'department'))
    valid = !!record
  }
  if (!valid) notFound()
  return <Catalog locale={locale} section={section} slug={slug} query={await searchParams} />
}
