import { notFound, redirect } from 'next/navigation'
import { Suspense } from 'react'
import type { Query } from '@/components/store/catalog'
import { Home } from '@/components/store/home'
import { HomeLoader } from '@/components/store/loading-state'
import { pathFor, storefrontLocale, ui } from '@/lib/catalog/copy'
import { catalogMetadata } from '@/lib/catalog/metadata'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) return {}
  return catalogMetadata(locale, '/', ui.catalog[locale])
}

export default async function Page({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<Query> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const query = await searchParams
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    for (const item of Array.isArray(value) ? value : value ? [value] : []) search.append(key, item)
  }
  if (search.size) redirect(pathFor(locale, '/products') + '?' + search)
  return <div className="home-entry">
    <HomeLoader locale={locale} label={ui.loading[locale]} />
    <Suspense fallback={null}>
      <Home locale={locale} />
    </Suspense>
  </div>
}
