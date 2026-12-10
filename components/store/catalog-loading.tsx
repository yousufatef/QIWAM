'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'
import { LoadingState, ProductGridSkeleton, Skeleton } from './loading-state'
import Image from 'next/image'
import { categories, departments, goals } from '@/config/catalog'
import { localized } from '@/lib/catalog/rules'

function loadingHeading(pathname: string, locale: 'en' | 'ar') {
  const route = pathname.replace(/^\/(?:ar|_en)(?=\/|$)/, '')
  const [, section, slug] = route.split('/')
  if (!section || section === 'products') return ui.catalog[locale]
  if (section === 'offers') return ui.offers[locale]
  if (!slug) return ui[section === 'categories' ? 'categories' : section === 'brands' ? 'brands' : 'catalog'][locale]
  if (section === 'departments' && departments[slug]) return localized(departments[slug], locale)
  if (section === 'categories' && categories[slug]) return localized(categories[slug].label, locale)
  if (section === 'goals' && goals[slug]) return localized(goals[slug], locale)
  const words = slug.split('-')
  return locale === 'ar' ? words.join(' ') : words.map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')
}

export function CatalogLoading() {
  const pathname = usePathname()
  const locale = pathname.startsWith('/ar/') ? 'ar' : 'en'
  const route = pathname.replace(/^\/(?:ar|_en)(?=\/|$)/, '')
  const offers = route === '/offers'
  const allProducts = route === '/products'
  return <LoadingState label={ui.loading[locale]} className="catalog-page">
    <header className={'catalog-heading catalog-heading--loading' + (allProducts ? ' catalog-heading--all' : '') + (offers ? ' catalog-heading--offers' : '')}>
      <div><span className="catalog-loading-kicker">{locale === 'ar' ? 'اكتشف مجموعتنا' : 'DISCOVER QIWAM'}</span>
        <h1>{loadingHeading(pathname, locale)}</h1>
        {allProducts && <p>{locale === 'ar' ? 'منتجات مختارة للعناية والجمال والعافية، لكل يوم.' : 'Thoughtful essentials for beauty, wellness and everyday care.'}</p>}
      </div>
      {allProducts && <nav className="catalog-directories" aria-label={locale === 'ar' ? 'تصفّح حسب النوع' : 'Browse the collection'}>
        <Skeleton className="catalog-loading-chip" /><Skeleton className="catalog-loading-chip" />
      </nav>}
      {allProducts && <Image className="catalog-editorial-image" src="/brand/qawam-editorial.webp" alt="" width={720} height={480} sizes="(max-width: 700px) 100vw, 40vw" />}
      {offers && <div className="catalog-loading-orbit" aria-hidden="true" />}
    </header>
    <div className="catalog-layout" aria-hidden="true">
      <Skeleton className="catalog-controls catalog-toolbar-placeholder" />
      <Skeleton className="catalog-filter-placeholder" />
      <div className="catalog-content"><ProductGridSkeleton /></div>
    </div>
  </LoadingState>
}
