import { notFound } from 'next/navigation'
import { Tracking } from '@/components/store/tracking'
import { storefrontLocale } from '@/lib/catalog/copy'

export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function TrackPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <Tracking locale={locale} />
}
