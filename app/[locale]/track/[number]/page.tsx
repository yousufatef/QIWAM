import { notFound } from 'next/navigation'
import { Tracking } from '@/components/store/tracking'
import { storefrontLocale } from '@/lib/catalog/copy'
import { orderNumber } from '@/server/modules/commerce/schemas'

export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function TrackingPage({ params }: { params: Promise<{ locale: string; number: string }> }) {
  const { locale: segment, number } = await params
  const locale = storefrontLocale(segment)
  if (!locale || !orderNumber.test(number)) notFound()
  return <Tracking locale={locale} number={number} />
}
