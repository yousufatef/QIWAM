'use client'

import { usePathname } from 'next/navigation'
import { LoadingState, Skeleton } from '@/components/store/loading-state'
import { ui } from '@/lib/catalog/copy'

export default function OffersLoading() {
  const locale = usePathname().startsWith('/ar/') ? 'ar' : 'en'
  return <LoadingState label={ui.loading[locale]} className="offers-page offers-page--loading">
    <div className="offers-hero">
      <Skeleton className="offers-placeholder-title" />
      <Skeleton className="offers-placeholder-description" />
    </div>
    <div className="offers-toolbar">
      <Skeleton className="offers-placeholder-count" />
      <Skeleton className="sort-control" />
    </div>
    <div className="offers-grid" aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => <div className="offer-grid-item" key={index}>
        <div className="product-card">
          <div className="product-visual"><Skeleton className="product-media" /></div>
          <div className="product-body">
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line" />
            <Skeleton className="skeleton-line" />
          </div>
        </div>
        <div className="offer-card-actions">
          <Skeleton className="add-control" />
          <Skeleton className="compare-toggle" />
        </div>
      </div>)}
    </div>
  </LoadingState>
}
