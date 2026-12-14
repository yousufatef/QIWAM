'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { SITE } from '@/config/site'
import { defaultTaxonomy } from '@/config/catalog'
import type { TaxonomyRecord } from '@/lib/catalog/types'
import { informationCopy, storeInformation, verifiedSupportDestinations } from '@/config/store-information'
import { pathFor, ui } from '@/lib/catalog/copy'
import { BagLink } from './bag'
import { CompareLink } from './compare-controls'
import { SearchOverlay } from './search-overlay'
import { WishlistDrawer } from './wishlist'
import { StoreIcon } from './icons'
import type { Locale } from '@/lib/catalog/types'

const copy = {
  en: { nav: 'Shop departments', skip: 'Skip to content', note: 'Across Egypt', footer: 'Sports nutrition, beauty and everyday care in one place.', shop: 'Shop', care: 'Customer care', legal: 'Legal' },
  ar: { nav: 'تسوق حسب القسم', skip: 'انتقل إلى المحتوى', note: 'في جميع أنحاء مصر', footer: 'التغذية الرياضية والجمال والعناية اليومية في مكان واحد.', shop: 'التسوّق', care: 'خدمة العملاء', legal: 'المعلومات القانونية' },
}

const wordmarkImages = {
  header: { en: '/brand/Qiwam-English-Dark.svg', ar: '/brand/Qiwam-Arabic-Dark.svg' },
  footer: { en: '/brand/Qiwam-English-Light.svg', ar: '/brand/Qiwam-Arabic-Light.svg' },
} satisfies Record<'header' | 'footer', Record<Locale, string>>

function Wordmark({ locale, variant }: { locale: Locale; variant: 'header' | 'footer' }) {
  return <Link href={pathFor(locale)} className="wordmark">
    <Image src={wordmarkImages[variant][locale]} alt={SITE.names[locale]} width={144} height={48}
      loading={variant === 'header' ? 'eager' : 'lazy'} />
  </Link>
}

const fallbackDepartments = defaultTaxonomy().filter(row => row.kind === 'department')

export function StoreHeader({ locale, departments = fallbackDepartments, hasOffers = false }: { locale: Locale; departments?: TaxonomyRecord[]; hasOffers?: boolean }) {
  const pathname = usePathname()
  const reduceMotion = useReducedMotion()
  const nav = useRef<HTMLElement>(null)
  const other = locale === 'ar' ? 'en' : 'ar'
  const raw = pathname.replace(/^\/(?:ar|_en)(?=\/|$)/, '') || '/'
  const t = copy[locale]
  useEffect(() => {
    const strip = nav.current
    const active = strip?.querySelector<HTMLAnchorElement>('[aria-current="page"]')
    if (!strip || !active) return
    const revealActive = () => {
      const bounds = strip.getBoundingClientRect()
      const tab = active.getBoundingClientRect()
      if (tab.left < bounds.left || tab.right > bounds.right) {
        strip.scrollBy({ left: (tab.left + tab.right - bounds.left - bounds.right) / 2 })
      }
    }
    revealActive()
    const observer = new ResizeObserver(revealActive)
    observer.observe(strip)
    return () => observer.disconnect()
  }, [raw])
  return <>
    <a className="skip-link" href="#main-content">{t.skip}</a>
    <header className="store-header">
      <div className="store-meta"><div className="site-width">
        <span>{t.note}</span>
        <a href={pathFor(other, raw)} lang={other} onClick={event => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
          event.preventDefault()
          window.location.assign(pathFor(other, raw) + window.location.search)
        }}>{other === 'ar' ? 'العربية' : 'English'}</a>
      </div></div>
      <div className="site-width store-toolbar">
        <Wordmark locale={locale} variant="header" />
        <SearchOverlay locale={locale} navigation={departments} />
        <nav className="store-tools" aria-label={ui.catalog[locale]}>
          <CompareLink locale={locale} />
          <WishlistDrawer locale={locale} />
          <BagLink locale={locale} />
        </nav>
      </div>
      <div className="store-nav-wrap"><nav ref={nav} className="site-width store-nav" aria-label={t.nav}>
        <Link href={pathFor(locale, '/products')} aria-current={raw === '/products' ? 'page' : undefined}>{ui.catalog[locale]}</Link>
        <Link className="nav-offers" href={pathFor(locale, '/offers')} aria-current={raw.startsWith('/offers') ? 'page' : undefined}>
          {ui.offers[locale]}{hasOffers && <motion.span className="nav-offers-dot" aria-hidden="true"
            initial={false} animate={reduceMotion ? { opacity: 1 } : { opacity: [.72, 1, .72] }}
            transition={reduceMotion ? { duration: 0 } : { duration: 2.6, repeat: Infinity, ease: 'easeInOut' }} />}
        </Link>
        {departments.map(({ code, label, slug }) => {
          const href = '/departments/' + (slug ?? code)
          return <Link key={code} href={pathFor(locale, href)} aria-current={raw === href ? 'page' : undefined}>{label[locale]}</Link>
        })}
      </nav></div>
    </header>
  </>
}

const footerDesktop = '(min-width: 50.001rem)'
function subscribeToFooterLayout(update: () => void) {
  const media = window.matchMedia(footerDesktop)
  media.addEventListener('change', update)
  return () => media.removeEventListener('change', update)
}

export function StoreFooter({ locale, departments = fallbackDepartments }: { locale: Locale; departments?: TaxonomyRecord[] }) {
  const desktop = useSyncExternalStore(subscribeToFooterLayout, () => window.matchMedia(footerDesktop).matches, () => false)
  const t = copy[locale]
  const groups = [
    {
      title: t.shop, items: [
        { href: '/products', title: ui.catalog[locale] },
        { href: '/offers', title: ui.offers[locale] },
        ...departments.map(({ code, label, slug }) => ({ href: '/departments/' + (slug ?? code), title: label[locale] })),
      ]
    },
    {
      title: t.care, items: [
        { href: '/track', title: informationCopy.tracking[locale] },
        ...(['contact', 'support', 'shipping-and-delivery', 'returns-and-refunds'] as const).map(slug =>
          ({ href: '/' + slug, title: storeInformation[slug].title[locale] })),
      ]
    },
  ]
  return <footer className="store-footer"><div className="site-width">
    <div className="footer-grid">
      <div className="footer-brand">
        <Wordmark locale={locale} variant="footer" /><p>{t.footer}</p>
        {verifiedSupportDestinations.length > 0 && <nav aria-label={informationCopy.channels[locale]}>
          {verifiedSupportDestinations.map(destination => <a key={destination.href} href={destination.href}>{destination.label[locale]}</a>)}
        </nav>}
      </div>
      {groups.map(({ title, items }) => <details key={title} className="footer-group" open={desktop}>
        <summary tabIndex={desktop ? -1 : undefined} onClick={event => { if (desktop) event.preventDefault() }}>
          {title}<StoreIcon name="chevron-down" />
        </summary>
        <nav aria-label={title}>{items.map(item => <Link key={item.href} href={pathFor(locale, item.href)}>{item.title}</Link>)}</nav>
      </details>)}
    </div>
    <div className="footer-base">
      <nav aria-label={t.legal}>
        <Link href={pathFor(locale, '/privacy-policy')}>{storeInformation['privacy-policy'].title[locale]}</Link>
        <Link href={pathFor(locale, '/terms-and-conditions')}>{storeInformation['terms-and-conditions'].title[locale]}</Link>
      </nav>
      <small>© <bdi>{new Date().getUTCFullYear()}</bdi> {SITE.names[locale]}</small>
    </div>
  </div></footer>
}
