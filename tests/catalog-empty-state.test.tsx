import { renderToStaticMarkup } from 'react-dom/server'
import type { AnchorHTMLAttributes } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    <a href={href} {...props}>{children}</a>,
}))
vi.mock('@/lib/catalog/copy', () => import('../lib/catalog/copy'))

import { catalogEmptyCopy } from '../lib/catalog/copy'
import { CatalogEmptyState } from '../components/store/catalog-empty-state'

describe('catalog empty states', () => {
  for (const locale of ['en', 'ar'] as const) {
    const copy = catalogEmptyCopy[locale]
    const direction = locale === 'ar' ? 'rtl' : 'ltr'

    it(`renders all localized states accessibly in ${locale}`, () => {
      const catalog = renderToStaticMarkup(<CatalogEmptyState locale={locale} variant="catalog-empty" />)
      const section = renderToStaticMarkup(<CatalogEmptyState locale={locale} variant="section-empty" />)
      const filters = renderToStaticMarkup(<CatalogEmptyState locale={locale} variant="filters-empty" actionHref="/products" />)
      const search = renderToStaticMarkup(<CatalogEmptyState locale={locale} variant="search-empty" query="match & learn"
        onClearSearch={() => undefined} />)

      for (const markup of [catalog, section, filters, search]) {
        expect(markup).toContain('role="status"')
        expect(markup).toContain(`dir="${direction}"`)
        expect(markup).toContain('aria-hidden="true"')
      }
      expect(catalog).toContain(copy.catalogTitle)
      expect(catalog).not.toContain('<a ')
      expect(catalog).not.toContain('<button')
      expect(section).toContain(copy.sectionTitle)
      expect(section).toContain(copy.browseCategories)
      expect(section.match(/<a\b/g)).toHaveLength(1)
      expect(filters).toContain(copy.filtersTitle)
      expect(filters).toContain(copy.clearFilters)
      expect(filters).toContain('href="/products"')
      expect(filters.match(/<a\b/g)).toHaveLength(1)
      expect(search).toContain(copy.searchTitleBefore)
      expect(search).toContain('match &amp; learn')
      expect(search).toContain('dir="auto"')
      expect(search).toContain(copy.clearSearch)
      expect(search).toContain('<button')
      expect(search.match(/<(?:a|button)\b/g)).toHaveLength(1)
    })
  }
})
