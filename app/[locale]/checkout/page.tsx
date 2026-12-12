import { notFound } from 'next/navigation'
import { storefrontLocale } from '@/lib/catalog/copy'
import { activeZones, previewOrderTargetMatches } from '@/server/modules/commerce/service'
import { Checkout } from '@/components/store/checkout'
import { orderPlacementQuoteOnly, previewOrdersEnabled } from '@/config/demo'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const [zones, previewTargetVerified] = await Promise.all([activeZones(),
    previewOrdersEnabled() ? previewOrderTargetMatches() : true])
  return <Checkout locale={locale} zones={zones} quoteOnly={orderPlacementQuoteOnly() || !previewTargetVerified} />
}
