'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'

export function CatalogLoading() {
  const pathname = usePathname()
  const locale = pathname.startsWith('/ar/') ? 'ar' : 'en'
  const offers = pathname.endsWith('/offers')
  return <div className="catalog-page" role="status" aria-label={ui.loading[locale]} aria-busy="true">
    <header className={'catalog-heading' + (offers ? ' catalog-heading--offers' : '')}>
      <h1>{ui[offers ? 'offers' : 'catalog'][locale]}</h1>
    </header>
    <div className="catalog-layout" aria-hidden="true">
      <div className="catalog-controls catalog-toolbar-placeholder storefront-skeleton" />
      <div className="catalog-filter-placeholder storefront-skeleton" />
      <div className="catalog-content"><div className="product-grid">
        {Array.from({ length: 8 }, (_, index) => <div className="product-card" key={index}>
          <div className="product-media storefront-skeleton" />
          <div className="product-body"><span className="storefront-skeleton skeleton-line" />
            <span className="storefront-skeleton skeleton-line" /><span className="storefront-skeleton skeleton-line" /></div>
        </div>)}
      </div></div>
    </div>
  </div>
}
