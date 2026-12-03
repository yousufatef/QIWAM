import { notFound } from 'next/navigation'
import { Bag } from '@/components/store/bag'
import { storefrontLocale } from '@/lib/catalog/copy'

export const metadata = { robots: { index: false, follow: true } }

export default async function BagPage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <Bag locale={locale} />
}
