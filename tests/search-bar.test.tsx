import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: () => {} }),
}))
vi.mock('@/config/site', () => import('../config/site'))
vi.mock('@/lib/catalog/copy', () => import('../lib/catalog/copy'))
vi.mock('@/lib/catalog/rules', () => import('../lib/catalog/rules'))
vi.mock('@/lib/catalog/search-history', () => import('../lib/catalog/search-history'))
vi.mock('@/lib/catalog/search-query', () => import('../lib/catalog/search-query'))
vi.mock('@/lib/catalog/search-request', () => import('../lib/catalog/search-request'))
vi.mock('@/components/shared/button', () => import('../components/shared/button'))

import { SearchOverlay } from '../components/store/search-overlay'

describe('Storefront inline search bar', () => {
  it('renders a direct combobox search input inside the header without a dialog or trigger button', () => {
    const html = renderToStaticMarkup(<SearchOverlay locale="en" />)
    expect(html).toContain('id="store-search-input"')
    expect(html).toContain('type="search"')
    expect(html).toContain('role="combobox"')
    expect(html).toContain('aria-controls="store-search-suggestions"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('<dialog')
    expect(html).not.toContain('search-trigger')
  })

  it('localizes the placeholder and accessible label in Arabic', () => {
    const html = renderToStaticMarkup(<SearchOverlay locale="ar" />)
    expect(html).toContain('ابحث عن المنتجات والعلامات التجارية')
    expect(html).not.toContain('<dialog')
  })
})
