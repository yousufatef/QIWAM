'use client'

import Link from 'next/link'
import { useEffect, useSyncExternalStore } from 'react'
import { SITE } from '@/config/site'
import { pathFor, ui } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Copy, Locale } from '@/lib/catalog/types'
import { EmptyState } from './empty-state'
import { LoadingState, Skeleton } from './loading-state'

const storageKey = SITE.storageKey + ':recent-products'
const eventName = storageKey + ':change'
const limit = 4
type ViewedProduct = { slug: string; title: Copy }

function snapshot() {
  try { return localStorage.getItem(storageKey) ?? '[]' } catch { return '[]' }
}

function subscribe(update: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) update() }
  window.addEventListener('storage', onStorage)
  window.addEventListener(eventName, update)
  return () => {
    window.removeEventListener('storage', onStorage)
    window.removeEventListener(eventName, update)
  }
}

function read(value: string): ViewedProduct[] {
  try {
    const products: unknown = JSON.parse(value)
    if (!Array.isArray(products)) return []
    return products.filter((product: unknown): product is ViewedProduct => {
      if (!product || typeof product !== 'object' || !('slug' in product) || !('title' in product)) return false
      const { slug, title } = product
      return typeof slug === 'string' && /^[a-z0-9-]+$/.test(slug) && Boolean(title) && typeof title === 'object' &&
        title !== null && 'en' in title && 'ar' in title && typeof title.en === 'string' && typeof title.ar === 'string'
    }).slice(0, limit)
  } catch { return [] }
}

export function RecordProductView({ slug, title }: ViewedProduct) {
  useEffect(() => {
    const products = read(snapshot()).filter(product => product.slug !== slug)
    try {
      localStorage.setItem(storageKey, JSON.stringify([{ slug, title }, ...products].slice(0, limit)))
      window.dispatchEvent(new Event(eventName))
    } catch { /* Viewing the product does not depend on browser storage. */ }
  }, [slug, title])
  return null
}

export function RecentlyViewed({ locale }: { locale: Locale }) {
  const saved = useSyncExternalStore(subscribe, snapshot, () => null)
  const label = locale === 'ar' ? 'شاهدتها مؤخرًا' : 'Recently viewed'
  const products = saved === null ? [] : read(saved)
  return <section className="home-section" aria-labelledby="recently-viewed-heading">
    <h2 id="recently-viewed-heading">{label}</h2>
    {saved === null ? <LoadingState label={ui.loading[locale]}><Skeleton className="recent-products-placeholder" /></LoadingState> :
      products.length === 0 ? <EmptyState variant="compact" heading="h3"
        title={locale === 'ar' ? 'لم تشاهد أي منتجات بعد' : 'No recently viewed products'}
        action={<Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>} /> :
        <ul className="recent-products">{products.map(product => <li key={product.slug}>
          <Link href={pathFor(locale, '/products/' + product.slug)}>{localized(product.title, locale)}</Link>
        </li>)}</ul>}
  </section>
}
