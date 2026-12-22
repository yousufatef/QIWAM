'use client'

import Link from 'next/link'
import { useAnimate, useReducedMotion } from 'motion/react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useLayoutEffect, useState } from 'react'
import { pathFor, sorts, ui } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { StoreOffer } from '@/lib/catalog/offers'
import type { Locale } from '@/lib/catalog/types'
import { CompareToggle } from './compare-controls'
import { ProductCard } from './product-card'
import { QuickAdd, useBagLines } from './bag'

const copy = {
  en: {
    title: 'Current offers',
    description: 'Special prices on everyday essentials.',
    count: (total: number) => total === 1 ? '1 offer' : `${total} offers`,
    sort: 'Sort by',
    noOffers: 'There are no offers right now. Explore the full collection.',
  },
  ar: {
    title: 'العروض الحالية',
    description: 'أساسيات العناية اليومية بأسعار مميزة.',
    count: (total: number) => `عدد العروض ${total.toLocaleString('ar-EG')}`,
    sort: 'ترتيب حسب',
    noOffers: 'لا توجد عروض حاليًا. تصفّح المجموعة كاملة.',
  },
}

const offerSorts = ['featured', 'price-asc', 'price-desc'] as const

export function OffersExperience({ offers, locale }: { offers: StoreOffer[]; locale: Locale }) {
  const t = copy[locale]
  const params = useSearchParams()
  const highlight = params.get('highlight')
  const bagIds = new Set(useBagLines().map(line => line.id))
  const reduceMotion = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLDivElement>()
  const [highlighted, setHighlighted] = useState(false)
  const sort = offerSorts.find(key => key === params.get('sort')) ?? 'featured'
  const results = sort === 'featured' ? offers : [...offers].sort((a, b) =>
    sort === 'price-asc' ? a.variant.price - b.variant.price : b.variant.price - a.variant.price)

  function changeSort(value: string) {
    const url = new URL(window.location.href)
    if (value === 'featured') url.searchParams.delete('sort')
    else url.searchParams.set('sort', value)
    window.history.replaceState(null, '', url)
  }

  useLayoutEffect(() => {
    if (reduceMotion) return
    const controls = animate('.offers-hero, .offer-grid-item', { opacity: [0, 1], y: [5, 0] }, {
      duration: .28, ease: 'easeOut', delay: index => Math.min(index, 3) * .035,
    })
    return () => controls.stop()
  }, [animate, reduceMotion])
  const hasHighlight = Boolean(highlight && offers.some(offer => offer.product.slug === highlight))

  useEffect(() => {
    if (!hasHighlight) return
    let timeout = 0
    const frame = window.requestAnimationFrame(() => {
      const target = document.getElementById('offer-' + highlight)
      if (!target) return
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
      setHighlighted(true)
      timeout = window.setTimeout(() => setHighlighted(false), 1800)
    })
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(timeout) }
  }, [highlight, hasHighlight, reduceMotion])

  return <div className="offers-page" ref={scope}>
    <header className="offers-hero">
      <h1>{t.title}</h1>
      {offers.length > 0 && <p>{t.description}</p>}
    </header>
    {offers.length === 0 ? <div className="offers-empty">
      <p>{t.noOffers}</p>
      <Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>
    </div> : <>
      <div className="offers-toolbar">
        <span>{t.count(offers.length)}</span>
        {offers.length > 1 && <label>
          <span>{t.sort}</span>
          <select value={sort} onChange={event => changeSort(event.target.value)}>
            {offerSorts.map(key => <option key={key} value={key}>{sorts[key][locale]}</option>)}
          </select>
        </label>}
      </div>
      <div className="offers-grid">
        {results.map(({ product, variant }, index) => {
          const title = localized(product.title, locale)
          return <div id={'offer-' + product.slug} key={product.id}
            className={'offer-grid-item' + (highlighted && highlight === product.slug ? ' is-highlighted' : '')}>
            <ProductCard product={product} variant={variant} locale={locale} eager={index < 4} showSavings />
            <div className="offer-card-actions">
              <QuickAdd locale={locale} variantId={variant.id} price={variant.price} productTitle={title}
                inBag={bagIds.has(variant.id)} />
              <CompareToggle slug={product.slug} locale={locale} productTitle={title} iconOnly />
            </div>
          </div>
        })}
      </div>
    </>}
  </div>
}
