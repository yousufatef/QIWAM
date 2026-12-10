import { renderToStaticMarkup } from 'react-dom/server'
import type { AnchorHTMLAttributes } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { PublicProduct, Variant } from '../lib/catalog/types'

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    <a href={href} {...props}>{children}</a>,
}))
vi.mock('@/config/catalog', () => import('../config/catalog'))
vi.mock('@/lib/catalog/copy', () => import('../lib/catalog/copy'))
vi.mock('@/lib/catalog/discovery', () => import('../lib/catalog/discovery'))
vi.mock('@/lib/catalog/listing-card', () => import('../lib/catalog/listing-card'))
vi.mock('@/lib/catalog/rules', () => import('../lib/catalog/rules'))
vi.mock('../components/store/bag', () => ({ QuickAdd: () => <button>Add to bag</button> }))
vi.mock('../components/store/compare-controls', () => ({ CompareToggle: () => <button>Compare</button> }))
vi.mock('../components/store/product-card-media', () => ({ ProductCardMedia: () => null }))
vi.mock('../components/store/wishlist', () => ({ WishlistToggle: () => <button>Save to wishlist</button> }))

import { ProductCard } from '../components/store/product-card'

const copy = (en: string, ar = en) => ({ en, ar })
const productFor = (variant: Variant): PublicProduct => ({
  id: 'creatine', slug: 'creatine', department: 'sports-supplements', category: 'creatine',
  type: 'creatine-monohydrate', title: copy('Creatine Monohydrate'), description: copy(''),
  images: [], goals: [], attributes: {}, facts: [], featured: false, imported: false,
  active: true, sortOrder: 0, createdAt: '2026-12-09', servings: 30, variants: [variant],
})
const variantFor = (patch: Partial<Variant> = {}): Variant => ({
  id: 'variant', sku: 'CREATINE-300', pack: { amount: 300, unit: 'g' }, price: 480,
  compareAt: 540, stock: 12, servings: 30, servingSize: copy('5 g'), images: [], sortOrder: 0, active: true, ...patch,
})

describe('ProductCard pricing', () => {
  it('shows current and valid compare-at prices, without price-per-serving copy', () => {
    const html = renderToStaticMarkup(<ProductCard product={productFor(variantFor())}
      variant={variantFor()} locale="en" />)

    expect(html).toContain('class="product-current-price"')
    expect(html).toContain('class="product-offer-price"')
    expect(html).toContain('class="sale-tag"')
    expect(html).not.toContain('EGP per serving')
  })

  it('keeps wishlist as the only inline product action', () => {
    const variant = variantFor()
    const html = renderToStaticMarkup(<ProductCard product={productFor(variant)} variant={variant} locale="en" />)

    expect(html).toContain('Save to wishlist')
    expect(html).not.toContain('Add to bag')
    expect(html).not.toContain('Compare')
  })

  it('omits a crossed-out price when compare-at is not greater than current price', () => {
    const variant = variantFor({ compareAt: 480 })
    const html = renderToStaticMarkup(<ProductCard product={productFor(variant)} variant={variant} locale="en" />)

    expect(html).toContain('class="product-current-price"')
    expect(html).not.toContain('product-offer-price')
  })
})
