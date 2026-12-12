import { notFound } from 'next/navigation'
import { storefrontLocale } from '@/lib/catalog/copy'
import { activeZones, checkoutQuoteOnly } from '@/server/modules/commerce/service'
import { Checkout } from '@/components/store/checkout'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const [zones, quoteOnly] = await Promise.all([activeZones(), checkoutQuoteOnly()])
  return <Checkout locale={locale} zones={zones} quoteOnly={quoteOnly} />
}
