'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'
import { LoadingState, ProductGridSkeleton, Skeleton } from './loading-state'
import { CatalogBannerSkeleton } from './catalog-banner'

export function CatalogLoading() {
  const pathname = usePathname()
  const locale = pathname.startsWith('/ar/') ? 'ar' : 'en'
  const offers = pathname.replace(/^\/(?:ar|_en)(?=\/|$)/, '') === '/offers'
  const editorial = pathname.replace(/^\/(?:ar|_en)(?=\/|$)/, '') === '/products'
  return <LoadingState label={ui.loading[locale]} className="catalog-page">
    <CatalogBannerSkeleton offer={offers} editorial={editorial} />
    <div className="catalog-layout" aria-hidden="true">
      <Skeleton className="catalog-controls catalog-toolbar-placeholder" />
      <Skeleton className="catalog-filter-placeholder" />
      <div className="catalog-content"><ProductGridSkeleton /></div>
    </div>
  </LoadingState>
}
