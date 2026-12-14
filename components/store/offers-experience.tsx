'use client'

import Image from 'next/image'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { categories } from '@/config/catalog'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { StoreOffer } from '@/lib/catalog/offers'
import type { Locale } from '@/lib/catalog/types'
import { CompareToggle } from './compare-controls'
import { ProductCard } from './product-card'
import { QuickAdd } from './bag'
import { StoreIcon } from './icons'

const copy = {
  en: {
    eyebrow: 'A little more for your everyday', title: 'Offers, thoughtfully chosen',
    description: 'Explore current price reductions across the Qiwam collection.',
    spotlight: 'QIWAM SELECT · CURRENT OFFER', save: 'You save', shop: 'Shop this offer', all: 'View all offers',
    filterLabel: 'Filter offers', tabs: { all: 'All offers', bundles: 'Bundles & sets', flash: 'Flash deals', category: 'Category discounts' },
    add: 'Add to bag', compare: 'Compare', empty: 'No offers in this collection right now.',
    noOffers: 'There are no current price reductions. Explore the full collection instead.',
    previous: 'Previous offer', next: 'Next offer', offerSelector: 'Choose a featured offer', discount: 'OFF',
  },
  ar: {
    eyebrow: '\u0644\u0645\u0633\u0629 \u0625\u0636\u0627\u0641\u064a\u0629 \u0644\u064a\u0648\u0645\u0643',
    title: '\u0639\u0631\u0648\u0636 \u0645\u062e\u062a\u0627\u0631\u0629 \u0628\u0639\u0646\u0627\u064a\u0629',
    description: '\u0627\u0643\u062a\u0634\u0641 \u062a\u062e\u0641\u064a\u0636\u0627\u062a \u0627\u0644\u0623\u0633\u0639\u0627\u0631 \u0627\u0644\u062d\u0627\u0644\u064a\u0629 \u0639\u0644\u0649 \u0645\u062c\u0645\u0648\u0639\u0629 \u0642\u0648\u0627\u0645.',
    spotlight: '\u0627\u062e\u062a\u064a\u0627\u0631 \u0642\u0648\u0627\u0645 · \u0639\u0631\u0636 \u062d\u0627\u0644\u064a', save: '\u062a\u0648\u0641\u0651\u0631', shop: '\u062a\u0633\u0648\u0651\u0642 \u0627\u0644\u0639\u0631\u0636', all: '\u0639\u0631\u0636 \u0643\u0644 \u0627\u0644\u0639\u0631\u0648\u0636',
    filterLabel: '\u062a\u0635\u0641\u064a\u0629 \u0627\u0644\u0639\u0631\u0648\u0636', tabs: { all: '\u0643\u0644 \u0627\u0644\u0639\u0631\u0648\u0636', bundles: '\u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0627\u062a \u0648\u0627\u0644\u062d\u0632\u0645', flash: '\u0639\u0631\u0648\u0636 \u0633\u0631\u064a\u0639\u0629', category: '\u062a\u062e\u0641\u064a\u0636\u0627\u062a \u0627\u0644\u0641\u0626\u0627\u062a' },
    add: '\u0623\u0636\u0641 \u0625\u0644\u0649 \u0627\u0644\u062d\u0642\u064a\u0628\u0629', compare: '\u0642\u0627\u0631\u0646', empty: '\u0644\u0627 \u062a\u0648\u062c\u062f \u0639\u0631\u0648\u0636 \u0641\u064a \u0647\u0630\u0647 \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629 \u062d\u0627\u0644\u064a\u064b\u0627.',
    noOffers: '\u0644\u0627 \u062a\u0648\u062c\u062f \u062a\u062e\u0641\u064a\u0636\u0627\u062a \u062d\u0627\u0644\u064a\u0629 \u0639\u0644\u0649 \u0627\u0644\u0623\u0633\u0639\u0627\u0631. \u062a\u0635\u0641\u062d \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629 \u0628\u0627\u0643\u0645\u0644\u0647\u0627.',
    previous: '\u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u0633\u0627\u0628\u0642', next: '\u0627\u0644\u0639\u0631\u0636 \u0627\u0644\u062a\u0627\u0644\u064a', offerSelector: '\u0627\u062e\u062a\u0631 \u0639\u0631\u0636\u064b\u0627 \u0645\u0645\u064a\u0632\u064b\u0627', discount: '\u062e\u0635\u0645',
  },
} as const

function offerDiscount(offer: StoreOffer) {
  return Math.round(100 * (offer.variant.compareAt! - offer.variant.price) / offer.variant.compareAt!)
}

function offerTitle(offer: StoreOffer, locale: Locale) { return localized(offer.product.title, locale) }

export function OffersSpotlight({ offers, locale }: { offers: StoreOffer[]; locale: Locale }) {
  const t = copy[locale]
  const reduceMotion = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [hovering, setHovering] = useState(false)
  const [focused, setFocused] = useState(false)
  const [interacting, setInteracting] = useState(false)
  const offer = offers[index]
  const image = offer && (offer.variant.images[0] ?? offer.product.images[0])
  const title = offer ? offerTitle(offer, locale) : ''
  const percent = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' })
  useEffect(() => {
    if (offers.length < 2 || reduceMotion || hovering || focused || interacting) return
    const timer = window.setInterval(() => setIndex(current => (current + 1) % offers.length), 5000)
    return () => window.clearInterval(timer)
  }, [offers.length, reduceMotion, hovering, focused, interacting])
  if (!offer) return null
  const select = (next: number) => setIndex((next + offers.length) % offers.length)
  return <div className="offer-spotlight" onMouseEnter={() => setHovering(true)} onMouseLeave={() => { setHovering(false); setInteracting(false) }}
    onPointerDown={() => setInteracting(true)} onPointerUp={() => setInteracting(false)} onPointerCancel={() => setInteracting(false)}
    onFocusCapture={() => setFocused(true)} onBlurCapture={event => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setFocused(false)
    }}>
    <div className="offer-spotlight-stage">
      <AnimatePresence mode="wait" initial={false}>
        <motion.article key={offer.product.id + offer.variant.id} className="offer-spotlight-feature"
          initial={reduceMotion ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? undefined : { opacity: 0, y: -8 }} transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 190, damping: 25 }}>
          <Link className="offer-spotlight-image" href={pathFor(locale, '/products/' + offer.product.slug) + '?v=' + encodeURIComponent(offer.variant.sku)}>
            {image && <Image src={image.url} alt={localized(image.alt, locale) || title} width={900} height={720} sizes="(max-width: 48rem) 90vw, (max-width: 64rem) 58vw, 48vw" priority={index === 0} unoptimized />}
            <span className="offer-spotlight-discount"><bdi>{percent.format(offerDiscount(offer) / 100)}</bdi><small>{t.discount}</small></span>
          </Link>
          <div className="offer-spotlight-copy">
            <span className="offer-eyebrow">{t.spotlight}</span>
            <h3>{title}</h3>
            <p>{localized(offer.product.subtitle, locale) || localized(offer.product.description, locale)}</p>
            <div className="offer-spotlight-price"><del><bdi>{money(offer.variant.compareAt!, locale)}</bdi></del>
              <strong><bdi>{money(offer.variant.price, locale)}</bdi></strong>
              <span>{t.save} <bdi>{money(offer.variant.compareAt! - offer.variant.price, locale)}</bdi></span>
            </div>
            <div className="offer-spotlight-actions">
              <Link className="button offer-spotlight-cta" href={pathFor(locale, '/products/' + offer.product.slug) + '?v=' + encodeURIComponent(offer.variant.sku)}>{t.shop}</Link>
              <Link className="offer-all-link" href={pathFor(locale, '/offers')}>{t.all}</Link>
            </div>
          </div>
        </motion.article>
      </AnimatePresence>
    </div>
    <div className="offer-selector" role="group" aria-label={t.offerSelector}>
      {offers.slice(0, 4).map((item, itemIndex) => {
        const selected = itemIndex === index
        const thumb = item.variant.images[0] ?? item.product.images[0]
        return <button key={item.product.id} type="button" className={'offer-selector-item' + (selected ? ' is-active' : '')}
          aria-pressed={selected} onMouseEnter={() => select(itemIndex)} onClick={() => select(itemIndex)}>
          {thumb && <Image src={thumb.url} alt="" width={68} height={68} sizes="68px" unoptimized />}
          <span className="offer-selector-copy"><strong>{offerTitle(item, locale)}</strong>
            <small><bdi>{percent.format(offerDiscount(item) / 100)}</bdi> {t.discount}</small></span>
          <span className="offer-selector-indicator" aria-hidden="true">{selected && <motion.span layoutId="offer-selector-indicator" />}</span>
        </button>
      })}
    </div>
    {offers.length > 1 && <div className="offer-spotlight-arrows" role="group" aria-label={t.offerSelector}>
      <button type="button" aria-label={locale === 'ar' ? t.next : t.previous} onClick={() => select(index + (locale === 'ar' ? 1 : -1))}><StoreIcon name="chevron-left" /></button>
      <button type="button" aria-label={locale === 'ar' ? t.previous : t.next} onClick={() => select(index + (locale === 'ar' ? -1 : 1))}><StoreIcon name="chevron-right" /></button>
    </div>}
  </div>
}

type Tab = 'all' | 'bundles' | 'flash' | 'category'
const tabs: Tab[] = ['all', 'bundles', 'flash', 'category']

export function OffersExperience({ offers, locale }: { offers: StoreOffer[]; locale: Locale }) {
  const t = copy[locale]
  const pathname = usePathname()
  const router = useRouter()
  const search = useSearchParams()
  const reduceMotion = useReducedMotion()
  const requestedTab = search.get('tab') as Tab | null
  const highlight = search.get('highlight')
  const tabFromQuery = tabs.includes(requestedTab as Tab) ? requestedTab as Tab : 'all'
  const hasHighlight = Boolean(highlight && offers.some(offer => offer.product.slug === highlight))
  const activeTab = hasHighlight ? 'all' : tabFromQuery
  const list = useMemo(() => activeTab === 'all' ? offers : [], [activeTab, offers])
  const [highlighted, setHighlighted] = useState(false)
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const counts: Record<Tab, number> = { all: offers.length, bundles: 0, flash: 0, category: 0 }

  useEffect(() => {
    if (!hasHighlight || tabFromQuery === 'all') return
    const params = new URLSearchParams(search.toString())
    params.delete('tab')
    const query = params.toString()
    router.replace(pathname + (query ? '?' + query : ''), { scroll: false })
  }, [hasHighlight, tabFromQuery, search, pathname, router])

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
  }, [highlight, hasHighlight, activeTab, list.length, reduceMotion])

  function chooseTab(tab: Tab) {
    const params = new URLSearchParams(search.toString())
    params.delete('highlight')
    if (tab === 'all') params.delete('tab')
    else params.set('tab', tab)
    const query = params.toString()
    router.push(pathname + (query ? '?' + query : ''), { scroll: false })
  }

  return <div className="offers-page">
    <header className="offers-hero">
      <div className="offers-hero-copy"><span className="offer-eyebrow">QIWAM · {t.eyebrow}</span>
        <h1>{t.title}</h1><p>{t.description}</p></div>
      <span className="offers-hero-mark" aria-hidden="true"><StoreIcon name="tag" /></span>
    </header>
    <nav className="offer-tabs" aria-label={t.filterLabel}>
      {tabs.map(tab => <button key={tab} type="button" className="offer-tab" aria-pressed={activeTab === tab}
        onClick={() => chooseTab(tab)}>{t.tabs[tab]}<span>{number.format(counts[tab])}</span>
        {activeTab === tab && <motion.i layoutId="offer-tab-indicator" transition={{ type: 'spring', stiffness: 330, damping: 32 }} />}</button>)}
    </nav>
    {offers.length === 0 ? <div className="offers-empty"><p>{t.noOffers}</p><Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link></div> : list.length === 0 ?
      <div className="offers-empty"><p>{t.empty}</p></div> :
      <motion.div className="offers-grid" layout={!reduceMotion} initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: reduceMotion ? 0 : .055 } } }}>
        <AnimatePresence mode="popLayout">
          {list.map((offer, index) => {
            const id = 'offer-' + offer.product.slug
            const title = offerTitle(offer, locale)
            return <motion.article id={id} key={offer.product.id}
              className={'offer-grid-item' + (highlighted && highlight === offer.product.slug ? ' is-highlighted' : '')}
              layout={!reduceMotion} variants={{ hidden: { opacity: 0, y: reduceMotion ? 0 : 12 }, visible: { opacity: 1, y: 0 } }}
              animate={highlighted && highlight === offer.product.slug && !reduceMotion
                ? { backgroundColor: ['#e9f0e8', '#ffffff', '#e9f0e8'] } : undefined}
              exit={reduceMotion ? undefined : { opacity: 0, y: -6 }} transition={{ duration: .24 }}>
              <ProductCard product={offer.product} variant={offer.variant} locale={locale} eager={index < 4} showSavings />
              <div className="offer-card-actions">
                <QuickAdd locale={locale} variantId={offer.variant.id} price={offer.variant.price} productTitle={title} buttonText={t.add} />
                <CompareToggle slug={offer.product.slug} locale={locale} productTitle={title} />
              </div>
              <Link className="offer-card-link" href={pathFor(locale, '/products/' + offer.product.slug) + '?v=' + encodeURIComponent(offer.variant.sku)}>
                {categories[offer.product.category]?.label[locale] ?? title}
              </Link>
            </motion.article>
          })}
        </AnimatePresence>
      </motion.div>}
  </div>
}
