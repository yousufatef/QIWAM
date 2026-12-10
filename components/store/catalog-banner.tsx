import Image from 'next/image'
import Link from 'next/link'
import { pathFor, ui } from '@/lib/catalog/copy'
import type { Locale, Image as CatalogImage } from '@/lib/catalog/types'

function productCount(count: number, locale: Locale) {
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(count)
  if (locale === 'en') return `${number} ${count === 1 ? 'product' : 'products'}`
  const plural = new Intl.PluralRules('ar').select(count)
  const label = plural === 'zero' ? 'منتجات' : plural === 'one' ? 'منتج' : plural === 'two' ? 'منتجان' : plural === 'few' ? 'منتجات' : 'منتجًا'
  return <>{number} {label}</>
}

export function CatalogBanner({ locale, title, description, count, image, breadcrumb, offer = false, editorial = false, highestDiscount }: {
  locale: Locale; title: string; description?: string; count: number; image?: CatalogImage; breadcrumb?: string; offer?: boolean; editorial?: boolean; highestDiscount?: number
}) {
  return <header className={'catalog-banner' + (offer ? ' catalog-banner--offers' : editorial ? ' catalog-banner--all' : '')}>
    {offer && <span className="catalog-banner-pattern" aria-hidden="true">%</span>}
    <div className="catalog-banner-copy">
      <nav className="catalog-banner-breadcrumb" aria-label={locale === 'ar' ? 'مسار التنقل' : 'Breadcrumb'}>
        <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>
        {(breadcrumb ?? title) !== ui.catalog[locale] && <><span aria-hidden="true">/</span><span aria-current="page">{breadcrumb ?? title}</span></>}
      </nav>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      <p className="catalog-banner-count" aria-live="polite">{productCount(count, locale)}</p>
    </div>
    {offer && highestDiscount !== undefined && highestDiscount > 0 && <div className="catalog-banner-offer-value" aria-label={locale === 'ar' ? 'أعلى خصم' : 'Highest discount'}><strong><bdi>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' }).format(highestDiscount)}</bdi></strong></div>}
  </header>
}

export function CatalogBannerSkeleton({ offer = false, editorial = false }: { offer?: boolean; editorial?: boolean }) {
  return <div className={'catalog-banner catalog-banner--skeleton' + (offer ? ' catalog-banner--offers' : editorial ? ' catalog-banner--all' : '')} aria-hidden="true">
    {offer && <span className="catalog-banner-pattern">%</span>}
    <div className="catalog-banner-copy">
      <span className="storefront-skeleton catalog-banner-skeleton-crumb" />
      <span className="storefront-skeleton catalog-banner-skeleton-title" />
      <span className="storefront-skeleton catalog-banner-skeleton-description" />
      <span className="storefront-skeleton catalog-banner-skeleton-count" />
    </div>
    {!offer && !editorial && <span className="storefront-skeleton catalog-banner-skeleton-image" />}
  </div>
}
