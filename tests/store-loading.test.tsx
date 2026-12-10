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
  it('renders a spinner icon with an accessible English status label', () => {
    route.pathname = '/products'
    const html = renderToStaticMarkup(<Loading />)

    expect(html).toContain('class="store-route-loading"')
    expect(html).toContain('role="status"')
    expect(html).toContain(`aria-label="${ui.loading.en}"`)
    expect(html).not.toContain(`>${ui.loading.en}<`)
    expect(html).toContain('class="q-spinner"')
    expect(html).not.toContain('loading-grid')
  })

  it('localizes the spinner status for Arabic routes', () => {
    route.pathname = '/ar/products'
    const html = renderToStaticMarkup(<Loading />)

    expect(html).toContain(ui.loading.ar)
  })

  it('uses labeled route shapes for product details and comparison', () => {
    const detail = renderToStaticMarkup(<ProductDetailsSkeleton label={ui.loading.en} />)
    const compare = renderToStaticMarkup(<CompareSkeleton label={ui.loading.ar} />)
    expect(detail).toContain('product-gallery-area product-hero-media')
    expect(detail).toContain(`aria-label="${ui.loading.en}"`)
    expect(compare).toContain('compare-skeleton-card')
    expect(compare).toContain(`aria-label="${ui.loading.ar}"`)
    expect(detail + compare).not.toContain('q-spinner')
  })
})
