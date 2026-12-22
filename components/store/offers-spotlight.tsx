'use client'

import Image from 'next/image'
import Link from 'next/link'
import { AnimatePresence, motion, useReducedMotion, type Variants } from 'motion/react'
import { useId, useState } from 'react'
import { money, pathFor } from '@/lib/catalog/copy'
import type { StoreOffer } from '@/lib/catalog/offers'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { StoreIcon } from './icons'
import '@/styles/offers-spotlight.css'

const copy = {
  en: { label: 'Featured offer', shop: 'Shop Now', all: 'Explore all offers', previous: 'Previous offer', next: 'Next offer', original: 'Original price' },
  ar: { label: 'عرض مميز', shop: 'تسوّق الآن', all: 'استكشف كل العروض', previous: 'العرض السابق', next: 'العرض التالي', original: 'السعر الأصلي' },
}

const reveal: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: .42, ease: 'easeOut' } },
}

const slide: Variants = {
  enter: (offset: number) => ({ opacity: 0, x: offset }),
  center: { opacity: 1, x: 0 },
  exit: (offset: number) => ({ opacity: 0, x: -offset }),
}

export function OffersSpotlight({ offers, locale }: { offers: StoreOffer[]; locale: Locale }) {
  const [{ index, direction }, setSlide] = useState({ index: 0, direction: 0 })
  const ringId = useId()
  const reduced = useReducedMotion()
  const offer = offers[index] ?? offers[0]
  if (!offer) return null

  const { product, variant } = offer
  const image = variant.images[0] ?? product.images[0]
  const title = localized(product.title, locale)
  const href = pathFor(locale, '/products/' + product.slug) + '?v=' + encodeURIComponent(variant.sku)
  const original = variant.compareAt!
  const discount = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' })
    .format((variant.price - original) / original)
  const t = copy[locale]
  const rtl = locale === 'ar'
  const step = (delta: number) => setSlide(current => ({
    index: (current.index + delta + offers.length) % offers.length,
    direction: rtl ? -delta : delta,
  }))
  const offset = reduced ? 0 : direction * 36

  return <motion.article className="offer-spotlight" variants={reveal}
    initial={reduced ? false : 'hidden'} whileInView="visible" viewport={{ once: true, amount: .15 }}>
    <div className="offer-visual">
      {image && <Link className="offer-image" href={href} aria-label={title}>
        <AnimatePresence initial={false} custom={offset}>
          <motion.span key={variant.id} custom={offset} variants={slide} initial="enter" animate="center" exit="exit"
            transition={{ duration: reduced ? 0 : .32, ease: 'easeOut' }}>
            <Image src={image.url} alt={localized(image.alt, locale) || title} width={900} height={900}
              sizes="(max-width: 44rem) 80vw, (max-width: 80rem) 40vw, 500px" unoptimized />
          </motion.span>
        </AnimatePresence>
      </Link>}
      <motion.span className="offer-discount" variants={{ hidden: { scale: .85, opacity: 0 }, visible: { scale: 1, opacity: 1 } }}
        transition={{ duration: .35, delay: .22 }}>
        <motion.svg aria-hidden="true" viewBox="0 0 100 100" direction="ltr"
          variants={{ hidden: { rotate: -120 }, visible: { rotate: 0 } }}
          transition={{ duration: 2.4, delay: .22, ease: 'easeOut' }}>
          <defs>
            <path id={ringId} d="M50 12a38 38 0 1 1 0 76a38 38 0 1 1 0-76" />
          </defs>
          <text fill="currentColor" textAnchor="middle">
            {[0, 1, 2, 3].map(i => <textPath key={i} href={'#' + ringId} startOffset={12.5 + i * 25 + '%'}>QIWAM</textPath>)}
          </text>
          <path fill="currentColor" d="m50 6 3 4-3 4-3-4zm0 80 3 4-3 4-3-4zM6 50l4-3 4 3-4 3zm80 0 4-3 4 3-4 3z" />
        </motion.svg>
        <motion.bdi key={variant.id} initial={offset ? { opacity: 0, scale: .85 } : false}
          animate={{ opacity: 1, scale: 1 }} transition={{ duration: .25 }}>{discount}</motion.bdi>
      </motion.span>
      {offers.length > 1 && <>
        <button type="button" className="offer-prev" aria-label={t.previous} onClick={() => step(-1)}>
          <StoreIcon name={rtl ? 'chevron-right' : 'chevron-left'} />
        </button>
        <button type="button" className="offer-next" aria-label={t.next} onClick={() => step(1)}>
          <StoreIcon name={rtl ? 'chevron-left' : 'chevron-right'} />
        </button>
      </>}
    </div>
    <motion.div className="offer-details" variants={{ visible: { transition: { delayChildren: .12, staggerChildren: .07 } } }}>
      <motion.span className="offer-label" variants={reveal}>{t.label}</motion.span>
      <motion.div aria-live="polite" aria-atomic="true" variants={reveal}>
        <motion.div key={variant.id} initial={offset ? { opacity: 0, x: offset / 2 } : false}
          animate={{ opacity: 1, x: 0 }} transition={{ duration: .3, ease: 'easeOut' }}>
          <h2 id="home-offers-title">{title}</h2>
          <div className="offer-prices">
            <strong><bdi>{money(variant.price, locale)}</bdi></strong>
            <del><span className="offer-sr">{t.original} </span><bdi>{money(original, locale)}</bdi></del>
          </div>
        </motion.div>
      </motion.div>
      <motion.div className="offer-actions" variants={reveal}>
        <Link className="button offer-shop" href={href}>{t.shop}
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M3 12h17m-6-6 6 6-6 6" />
          </svg>
        </Link>
        <Link className="offer-explore" href={pathFor(locale, '/offers')}>{t.all}</Link>
      </motion.div>
    </motion.div>
  </motion.article>
}
