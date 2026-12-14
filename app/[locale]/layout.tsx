import { taxonomy } from '@/server/modules/catalog/service'
import { activeCatalogTaxonomy } from '@/lib/catalog/listing'
import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { storefrontLocale } from '@/lib/catalog/copy'
import { StoreFooter, StoreHeader } from '@/components/store/chrome'
import { StoreActionFeedbackProvider } from '@/components/store/action-feedback'
import { BagDrawerProvider } from '@/components/store/bag'
import { MotionAndSmoothScroll } from '@/components/shared/smooth-scroll'
import 'lenis/dist/lenis.css'
import '@/styles/storefront-scrollbars.scss'
import '@/styles/globals.scss'

export default async function StoreLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  const { departments } = activeCatalogTaxonomy(await taxonomy())
  return <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'} className="storefront-root"><body>
    <MotionAndSmoothScroll><StoreActionFeedbackProvider>
      <BagDrawerProvider locale={locale}>
        <StoreHeader locale={locale} departments={departments} />
        <main id="main-content" tabIndex={-1}>{children}</main>
        <StoreFooter locale={locale} departments={departments} />
      </BagDrawerProvider>
    </StoreActionFeedbackProvider></MotionAndSmoothScroll>
  </body></html>
}
