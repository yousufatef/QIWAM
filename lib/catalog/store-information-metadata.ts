import { storeInformation, type StoreInformationSlug } from '../../config/store-information'
import { catalogMetadata } from './metadata'
import type { Locale } from './types'

export function storeInformationMetadata(locale: Locale, slug: StoreInformationSlug) {
  const { title, summary } = storeInformation[slug]
  return {
    ...catalogMetadata(locale, '/' + slug, title[locale], summary[locale]),
    robots: { index: false, follow: true },
  }
}
