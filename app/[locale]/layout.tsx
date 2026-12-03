import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { storefrontLocale } from '@/lib/catalog/copy'
import { StoreFooter, StoreHeader } from '@/components/store/chrome'
import '@/styles/globals.scss'

export default async function StoreLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}><body>
    <StoreHeader locale={locale} />
    <main id="main-content" tabIndex={-1}>{children}</main>
    <StoreFooter locale={locale} />
  </body></html>
}
