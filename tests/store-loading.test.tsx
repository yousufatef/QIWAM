import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

const route = vi.hoisted(() => ({ pathname: '/' }))

vi.mock('next/navigation', () => ({
  usePathname: () => route.pathname,
}))
vi.mock('@/components/shared/spinner', () => import('../components/shared/spinner'))
vi.mock('@/lib/catalog/copy', () => import('../lib/catalog/copy'))

import Loading from '../app/[locale]/loading'
import { ui } from '../lib/catalog/copy'
import { CompareSkeleton, ProductDetailsSkeleton } from '../components/store/loading-state'

describe('Storefront route loading state', () => {
  it.each([['/', 'en'], ['/_en', 'en'], ['/ar', 'ar']] as const)(
    'renders the localized logo while %s loads',
    (pathname, locale) => {
      route.pathname = pathname
      const html = renderToStaticMarkup(<Loading />)

      expect(html).toContain('class="home-loading"')
      expect(html).toContain(`aria-label="${ui.loading[locale]}"`)
      expect(html).toContain(`class="home-loading-logo" lang="${locale}" aria-hidden="true"`)
      expect(html).not.toMatch(/q-spinner|storefront-skeleton/)
    },
  )

  it('renders a skeleton with an accessible English busy label', () => {
    route.pathname = '/products'
    const html = renderToStaticMarkup(<Loading />)

    expect(html).toContain('class="store-route-loading"')
    expect(html).toContain('role="status"')
    expect(html).toContain(`aria-label="${ui.loading.en}"`)
    expect(html).not.toContain(`>${ui.loading.en}<`)
    expect(html).toContain('storefront-skeleton')
    expect(html).not.toContain('loading-grid')
  })

  it('localizes the skeleton status for Arabic routes', () => {
    route.pathname = '/ar/products'
    const html = renderToStaticMarkup(<Loading />)

    expect(html).toContain(ui.loading.ar)
  })

  it('uses labeled route shapes for product details and comparison', () => {
    const detail = renderToStaticMarkup(<ProductDetailsSkeleton label={ui.loading.en} />)
    const compare = renderToStaticMarkup(<CompareSkeleton label={ui.loading.ar} hasProducts />)
    expect(detail).toContain('product-gallery-area product-hero-media')
    expect(detail).toContain(`aria-label="${ui.loading.en}"`)
    expect(compare).toContain('compare-skeleton-card')
    expect(compare).toContain(`aria-label="${ui.loading.ar}"`)
    expect(detail + compare).not.toContain('q-spinner')
  })

  it('shows empty comparison slots when no products are selected', () => {
    const html = renderToStaticMarkup(<CompareSkeleton label={ui.loading.en} hasProducts={false} />)
    expect(html).toContain('compare-skeleton-slot')
    expect(html).not.toContain('compare-skeleton-card')
  })
})
