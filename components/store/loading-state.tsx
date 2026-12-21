import type { ReactNode } from 'react'
import type { Locale } from '@/lib/catalog/types'

export function Skeleton({ className = '' }: { className?: string }) {
  return <span className={'storefront-skeleton ' + className} aria-hidden="true" />
}

export function LoadingState({ label, className, children, dir }: { label: string; className?: string; children: ReactNode; dir?: 'ltr' | 'rtl' }) {
  return <div className={className} dir={dir} role="status" aria-label={label} aria-busy="true">
    {children}
  </div>
}

export function ProductGridSkeleton() {
  return <div className="product-grid" aria-hidden="true">
    {Array.from({ length: 8 }, (_, index) => <div className="product-card" key={index}>
      <Skeleton className="product-media" />
      <div className="product-body">
        <Skeleton className="skeleton-line" /><Skeleton className="skeleton-line" /><Skeleton className="skeleton-line" />
      </div>
    </div>)}
  </div>
}

export function ProductDetailsSkeleton({ label }: { label: string }) {
  return <LoadingState label={label} className="product-page">
    <Skeleton className="skeleton-line route-skeleton-breadcrumb" />
    <div className="product-detail-grid">
      <div className="product-heading route-skeleton-copy">
        <Skeleton className="skeleton-line" /><Skeleton className="route-skeleton-title" />
      </div>
      <Skeleton className="product-gallery-area product-hero-media" />
      <div className="purchase-panel"><Skeleton className="route-skeleton-purchase" /></div>
    </div>
  </LoadingState>
}

export function CompareSkeleton({ label, hasProducts }: { label: string; hasProducts: boolean }) {
  return <LoadingState label={label} className="comparison-page">
    <header className="comparison-page-header compare-skeleton-header" aria-hidden="true">
      <div><Skeleton className="compare-skeleton-breadcrumb" /><Skeleton className="route-skeleton-title" /></div>
      <Skeleton className="compare-skeleton-toolbar" />
    </header>
    {hasProducts ? <div className="compare-skeleton compare-skeleton--products" aria-hidden="true">
      <Skeleton className="compare-skeleton-card" /><Skeleton className="compare-skeleton-card" />
      {Array.from({ length: 5 }, (_, index) => <Skeleton className="compare-skeleton-row" key={index} />)}
    </div> : <section className="comparison-start compare-skeleton-start" aria-hidden="true">
      <div className="compare-skeleton-intro"><Skeleton className="compare-skeleton-copy-title" /><Skeleton className="compare-skeleton-copy-line" /><Skeleton className="compare-skeleton-copy-line" /></div>
      <div className="comparison-start-slots">
        {[0, 1].map(index => <Skeleton className="compare-skeleton-slot" key={index} />)}
      </div>
    </section>}
  </LoadingState>
}

export function CartSkeleton({ label, count, drawer }: { label: string; count: number; drawer: boolean }) {
  return <LoadingState label={label} className={'bag-layout' + (drawer ? ' bag-layout--drawer' : '')}>
    <div className="stack bag-line-list" aria-hidden="true">
      {Array.from({ length: Math.max(1, count) }, (_, index) => <Skeleton key={index} className="bag-loading-row" />)}
    </div>
    <Skeleton className="bag-loading-summary" />
  </LoadingState>
}

export function WishlistSkeleton({ label, slugs }: { label: string; slugs: string[] }) {
  return <LoadingState label={label}>
    <ul className="wishlist-lines" aria-hidden="true">{slugs.map(slug => <li className="wishlist-line" key={slug}>
      <Skeleton className="wishlist-photo" />
      <span className="wishlist-item"><Skeleton className="skeleton-line" /><Skeleton className="skeleton-line" /><Skeleton className="skeleton-line" /></span>
      <Skeleton className="wishlist-placeholder-action" />
    </li>)}</ul>
  </LoadingState>
}

export function PageLoader({ label }: { label: string }) {
  return <LoadingState label={label} className="store-route-loading">
    <div className="route-loading-content" aria-hidden="true">
      <Skeleton className="route-skeleton-title" />
      <div className="route-loading-columns"><Skeleton className="route-loading-block" /><Skeleton className="route-loading-block" /></div>
    </div>
  </LoadingState>
}

export function HomeLoader({ locale, label }: { locale: Locale; label: string }) {
  return <LoadingState label={label} className="home-loading">
    <span className="home-loading-logo" lang={locale} aria-hidden="true" />
  </LoadingState>
}

export function CheckoutSkeleton({ locale, label }: { locale: Locale; label: string }) {
  return <LoadingState label={label} className="checkout-shell checkout-skeleton" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <div className="checkout-skeleton-breadcrumb"><Skeleton /><Skeleton /></div>
    <div className="checkout-heading-row">
      <Skeleton className="checkout-skeleton-title" />
      <Skeleton className="checkout-skeleton-language" />
    </div>
    <div className="checkout-layout" aria-hidden="true">
      <div className="checkout-skeleton-main">
        <section className="checkout-skeleton-section"><Skeleton className="checkout-skeleton-section-title" />
          <div className="checkout-skeleton-fields"><Skeleton /><Skeleton /></div>
        </section>
        <section className="checkout-skeleton-section"><Skeleton className="checkout-skeleton-section-title" />
          <div className="checkout-skeleton-fields"><Skeleton /><Skeleton /><Skeleton className="checkout-skeleton-wide" /><Skeleton className="checkout-skeleton-wide" /></div>
        </section>
        <section className="checkout-skeleton-section"><Skeleton className="checkout-skeleton-section-title" /><Skeleton className="checkout-skeleton-payment" /></section>
        <Skeleton className="checkout-skeleton-submit" />
      </div>
      <aside className="checkout-skeleton-summary"><Skeleton className="checkout-skeleton-section-title" />
        <Skeleton className="checkout-skeleton-item" /><Skeleton className="checkout-skeleton-item" />
        <Skeleton className="checkout-skeleton-total" /><Skeleton className="checkout-skeleton-promo" />
        <Skeleton className="checkout-skeleton-total" />
      </aside>
    </div>
  </LoadingState>
}
