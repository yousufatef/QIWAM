'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'
import { LoadingState, ProductGridSkeleton, Skeleton } from './loading-state'

export function CatalogLoading() {
  const pathname = usePathname()
  const locale = pathname.startsWith('/ar/') ? 'ar' : 'en'
  const offers = pathname.endsWith('/offers')
  return <LoadingState label={ui.loading[locale]} className="catalog-page">
    <header className={'catalog-heading' + (offers ? ' catalog-heading--offers' : '')}>
      <h1>{ui[offers ? 'offers' : 'catalog'][locale]}</h1>
    </header>
    <div className="catalog-layout" aria-hidden="true">
      <Skeleton className="catalog-controls catalog-toolbar-placeholder" />
      <Skeleton className="catalog-filter-placeholder" />
      <div className="catalog-content"><ProductGridSkeleton /></div>
    </div>
  </LoadingState>
}
