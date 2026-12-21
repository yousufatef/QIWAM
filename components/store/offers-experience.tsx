'use client'

import Link from 'next/link'
import { useReducedMotion } from 'motion/react'
import { useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { pathFor, ui } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { StoreOffer } from '@/lib/catalog/offers'
import type { Locale } from '@/lib/catalog/types'
import { CompareToggle } from './compare-controls'
import { ProductCard } from './product-card'
import { QuickAdd } from './bag'
import { StoreIcon } from './icons'

const copy = {
  en: {
    title: 'Current offers',
    description: 'Discover special prices on everyday essentials.',
    noOffers: 'There are no offers right now. Explore the full collection.',
  },
  ar: {
    title: 'العروض الحالية',
    description: 'اكتشف اختيارات للعناية اليومية بأسعار مميزة.',
    noOffers: 'لا توجد عروض حاليًا. تصفّح المجموعة كاملة.',
  },
}

export function OffersExperience({ offers, locale }: { offers: StoreOffer[]; locale: Locale }) {
  const t = copy[locale]
  const highlight = useSearchParams().get('highlight')
  const reduceMotion = useReducedMotion()
  const [highlighted, setHighlighted] = useState(false)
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

  return <div className="offers-page">
    <header className="offers-hero">
      <span className="offers-hero-mark" aria-hidden="true"><StoreIcon name="discount" /></span>
      <div>
        <h1>{t.title}</h1>
        {offers.length > 0 && <p>{t.description}</p>}
      </div>
    </header>
    {offers.length === 0 ? <div className="offers-empty">
      <p>{t.noOffers}</p>
      <Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>
    </div> : <div className="offers-grid">
      {offers.map(({ product, variant }, index) => {
        const title = localized(product.title, locale)
        return <div id={'offer-' + product.slug} key={product.id}
          className={'offer-grid-item' + (highlighted && highlight === product.slug ? ' is-highlighted' : '')}>
          <ProductCard product={product} variant={variant} locale={locale} eager={index < 4} showSavings />
          <div className="offer-card-actions">
            <QuickAdd locale={locale} variantId={variant.id} price={variant.price} productTitle={title} />
            <CompareToggle slug={product.slug} locale={locale} productTitle={title} iconOnly />
          </div>
        </div>
      })}
    </div>}
  </div>
}
