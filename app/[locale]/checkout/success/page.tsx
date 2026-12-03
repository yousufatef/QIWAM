import { notFound } from 'next/navigation'
import { Tracking } from '@/components/store/tracking'
import { storefrontLocale } from '@/lib/catalog/copy'
import { orderNumber } from '@/server/modules/commerce/schemas'

export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' }

export default async function SuccessPage({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ n?: string | string[] }>;
}) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const number = (await searchParams).n
  return <Tracking locale={locale} number={typeof number === 'string' && orderNumber.test(number) ? number : undefined} success />
}
