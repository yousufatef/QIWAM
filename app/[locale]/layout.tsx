import { notFound } from 'next/navigation'
import type { ReactNode } from 'react'
import { storefrontLocale } from '@/lib/catalog/copy'
import { StoreFooter, StoreHeader } from '@/components/store/chrome'
import { BagDrawerProvider } from '@/components/store/bag'
import { demoCatalogEnabled, neonDemoEnabled } from '@/config/demo'
import '@/styles/globals.scss'

export default async function StoreLayout({ children, params }: { children: ReactNode; params: Promise<{ locale: string }> }) {
  const locale = storefrontLocale((await params).locale)
  if (!locale) notFound()
  return <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}><body>
    <BagDrawerProvider locale={locale}>
    <StoreHeader locale={locale} />
    {demoCatalogEnabled() && <aside className="demo-notice">{locale === 'ar'
      ? 'معاينة تجريبية. الأسعار والمخزون والشحن للتوضيح.' + (neonDemoEnabled() ? ' إرسال الطلبات متوقف.' : ' الطلبات للتجربة فقط.')
      : 'Test catalog preview. Prices, stock and shipping are examples.' + (neonDemoEnabled()
        ? ' Order submission is disabled.' : ' Orders are for testing only.')}</aside>}
    <main id="main-content" tabIndex={-1}>{children}</main>
    <StoreFooter locale={locale} />
    </BagDrawerProvider>
  </body></html>
}
