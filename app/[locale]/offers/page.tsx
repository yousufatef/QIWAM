import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { OffersExperience } from '@/components/store/offers-experience'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { eligibleOffers } from '@/lib/catalog/offers'
import { storefrontLocale, ui } from '@/lib/catalog/copy'
import { storefrontCatalog } from '@/server/modules/catalog/service'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) return {}
  return catalogMetadata(locale, '/offers', ui.offers[locale])
}

export default async function Offers({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const offers = eligibleOffers(await storefrontCatalog())
  return <Suspense fallback={<div className="offers-page offers-page--loading" aria-hidden="true" />}>
    <OffersExperience offers={offers} locale={locale} />
  </Suspense>
}
