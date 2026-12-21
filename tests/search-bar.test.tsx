import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {} }),
}))
vi.mock('@/config/site', () => import('../config/site'))
vi.mock('@/config/catalog', () => import('../config/catalog'))
vi.mock('@/lib/catalog/copy', () => import('../lib/catalog/copy'))
vi.mock('@/lib/catalog/rules', () => import('../lib/catalog/rules'))
vi.mock('@/lib/catalog/search-history', () => import('../lib/catalog/search-history'))
vi.mock('@/lib/catalog/search-query', () => import('../lib/catalog/search-query'))
vi.mock('@/lib/catalog/search-request', () => import('../lib/catalog/search-request'))
vi.mock('@/components/shared/button', () => import('../components/shared/button'))
vi.mock('@/components/shared/motion-dialog', () => import('../components/shared/motion-dialog'))

import { SearchOverlay } from '../components/store/search-overlay'

describe('Storefront search sheet', () => {
  it('renders a search trigger and a labelled search input inside a closed dialog', () => {
    const html = renderToStaticMarkup(<SearchOverlay locale="en" />)
    expect(html).toContain('search-trigger')
    expect(html).toContain('q-button--secondary search-trigger')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('aria-controls="store-search-dialog"')
    expect(html).toContain('id="store-search-dialog"')
    expect(html).toContain('id="store-search-input"')
    expect(html).toContain('type="search"')
    expect(html).toContain('for="store-search-input"')
    expect(html).toContain('aria-label="Close search"')
    expect(html).toContain('aria-controls="store-search-suggestions"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('class="responsive-sheet search-dialog"')
  })

  it('localizes the placeholder and accessible label in Arabic', () => {
    const html = renderToStaticMarkup(<SearchOverlay locale="ar" />)
    expect(html).toContain('ابحث عن المنتجات والعلامات التجارية')
    expect(html).toContain('aria-label="ابحث عن المنتجات والعلامات التجارية"')
  })
})
