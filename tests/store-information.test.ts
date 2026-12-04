import { afterEach, describe, expect, it, vi } from 'vitest'
import { policySlugs, storeInformation, supportSlugs, verifiedSupportDestinations } from '../config/store-information'
import { storeInformationMetadata } from '../lib/catalog/store-information-metadata'

afterEach(() => vi.unstubAllEnvs())

describe('bilingual policy and support routes', () => {
  it('has a localized title and pending-stage description for every registered page', () => {
    const routes = [...policySlugs, ...supportSlugs]
    expect(new Set(routes).size).toBe(6)
    expect(Object.keys(storeInformation)).toEqual(routes)
    for (const slug of routes) {
      const page = storeInformation[slug]
      expect(page.title.en.trim()).toBeTruthy()
      expect(page.title.ar).toMatch(/\p{Script=Arabic}/u)
      expect(page.summary.en.trim()).toBeTruthy()
      expect(page.summary.ar).toMatch(/\p{Script=Arabic}/u)
    }
  })

  it('keeps all pending pages out of indexing even when the global indexing flag is enabled', () => {
    vi.stubEnv('NEXT_PUBLIC_INDEXABLE', 'true')
    for (const slug of [...policySlugs, ...supportSlugs]) {
      for (const locale of ['en', 'ar'] as const) {
        const metadata = storeInformationMetadata(locale, slug)
        expect(metadata.title).toContain(storeInformation[slug].title[locale])
        expect(metadata.robots).toEqual({ index: false, follow: true })
        expect(metadata.alternates).toEqual({
          canonical: (locale === 'ar' ? '/ar/' : '/') + slug,
          languages: { en: '/' + slug, ar: '/ar/' + slug, 'x-default': '/' + slug },
        })
      }
    }
  })

  it('keeps unapproved contact destinations unavailable during review', () => {
    expect(verifiedSupportDestinations).toEqual([])
  })
})
