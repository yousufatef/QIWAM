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

export function CatalogBanner({ locale, title, description, count, showCount = true, image, breadcrumb, offer = false, highestDiscount }: {
  locale: Locale; title: string; description?: string; count: number; showCount?: boolean; image?: CatalogImage; breadcrumb?: string; offer?: boolean; highestDiscount?: number
}) {
  const currentBreadcrumb = (breadcrumb ?? title) === ui.catalog[locale]
  return <header className={'catalog-banner' + (offer ? ' catalog-banner--offers' : '')}>
    <div className="catalog-banner-copy">
      <nav className="catalog-banner-breadcrumb" aria-label={locale === 'ar' ? 'مسار التنقل' : 'Breadcrumb'}>
        {currentBreadcrumb ? <span aria-current="page">{ui.catalog[locale]}</span> : <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>}
        {(breadcrumb ?? title) !== ui.catalog[locale] && <><span aria-hidden="true">/</span><span aria-current="page">{breadcrumb ?? title}</span></>}
      </nav>
      <h1>{title}</h1>
      {description && <p>{description}</p>}
      <div className={offer ? 'catalog-banner-metrics' : undefined}>
        {showCount && <p className="catalog-banner-count" aria-live="polite">{productCount(count, locale)}</p>}
        {offer && highestDiscount !== undefined && highestDiscount > 0 && <span className="catalog-banner-offer-value">
          {locale === 'ar' ? 'حتى ' : 'Up to '}<strong><bdi>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' }).format(highestDiscount)}</bdi></strong>
        </span>}
      </div>
      {offer && count > 0 && <a className="catalog-banner-cta" href="#catalog-results">{locale === 'ar' ? 'تصفح العروض' : 'Shop offers'}<span aria-hidden="true">→</span></a>}
    </div>
    {!offer && image && <Image className="catalog-banner-image" src={image.url} alt="" width={520} height={220} priority unoptimized />}
  </header>
}

export function CatalogBannerSkeleton({ offer = false, showImage = true }: { offer?: boolean; showImage?: boolean }) {
  return <div className={'catalog-banner catalog-banner--skeleton' + (offer ? ' catalog-banner--offers' : '')} aria-hidden="true">
    <div className="catalog-banner-copy">
      <span className="storefront-skeleton catalog-banner-skeleton-crumb" />
      <span className="storefront-skeleton catalog-banner-skeleton-title" />
      <span className="storefront-skeleton catalog-banner-skeleton-description" />
      <span className="storefront-skeleton catalog-banner-skeleton-count" />
    </div>
    {!offer && showImage && <span className="storefront-skeleton catalog-banner-skeleton-image" />}
  </div>
}
