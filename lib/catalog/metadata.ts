import type { Metadata } from 'next'
import { demoCatalogEnabled } from '../../config/demo'
import { SITE } from '../../config/site'
import { pathFor } from './copy'
import type { Locale } from './types'

export function catalogMetadata(locale: Locale, path: string, title: string, description?: string): Metadata {
  const origin = process.env.NEXT_PUBLIC_SITE_URL
  const en = pathFor('en', path)
  const ar = pathFor('ar', path)
  const name = SITE.names[locale]
  return {
    ...(origin ? { metadataBase: new URL(origin) } : {}),
    title: title + ' | ' + name,
    description,
    alternates: { canonical: locale === 'ar' ? ar : en, languages: { en, ar, 'x-default': en } },
    openGraph: { locale: locale === 'ar' ? 'ar_EG' : 'en_EG', siteName: name },
    robots: { index: !demoCatalogEnabled() && process.env.NEXT_PUBLIC_INDEXABLE === 'true', follow: true },
  }
}
