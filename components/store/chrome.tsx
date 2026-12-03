'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { SITE } from '@/config/site'
import { departments } from '@/config/catalog'
import { pathFor, ui } from '@/lib/catalog/copy'
import { BagLink } from './bag'
import { CompareLink } from './compare-controls'
import type { Locale } from '@/lib/catalog/types'

const copy = {
  en: { search: 'Search products and brands', nav: 'Shop departments', skip: 'Skip to content', note: 'Across Egypt', footer: 'Sports nutrition, beauty and everyday care in one place.' },
  ar: { search: 'ابحث عن المنتجات والعلامات التجارية', nav: 'تسوق حسب القسم', skip: 'انتقل إلى المحتوى', note: 'في جميع أنحاء مصر', footer: 'التغذية الرياضية والجمال والعناية اليومية في مكان واحد.' },
}

const wordmarkImages = {
  header: { en: '/brand/Qiwam-English-Dark.svg', ar: '/brand/Qiwam-Arabic-Dark.svg' },
  footer: { en: '/brand/Qiwam-English-Light.svg', ar: '/brand/Qiwam-Arabic-Light.svg' },
} satisfies Record<'header' | 'footer', Record<Locale, string>>

function Wordmark({ locale, variant }: { locale: Locale; variant: 'header' | 'footer' }) {
  return <Link href={pathFor(locale)} className="wordmark">
    <Image src={wordmarkImages[variant][locale]} alt={SITE.names[locale]} width={144} height={48} />
  </Link>
}

export function StoreHeader({ locale }: { locale: Locale }) {
  const pathname = usePathname()
  const other = locale === 'ar' ? 'en' : 'ar'
  const raw = pathname.replace(/^\/(?:ar|_en)(?=\/|$)/, '') || '/'
  const t = copy[locale]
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
        <form className="global-search" action={pathFor(locale, '/products')} role="search">
          <label className="visually-hidden" htmlFor="store-search">{ui.search[locale]}</label>
          <input id="store-search" type="search" name="q" placeholder={t.search} maxLength={120} />
          <button type="submit" aria-label={ui.search[locale]}><span aria-hidden="true" className="search-icon" /></button>
        </form>
        <nav className="store-tools" aria-label={ui.catalog[locale]}>
          <CompareLink locale={locale} />
          <BagLink locale={locale} />
        </nav>
      </div>
      <div className="store-nav-wrap"><nav className="site-width store-nav" aria-label={t.nav}>
        <Link href={pathFor(locale, '/products')} aria-current={raw === '/products' ? 'page' : undefined}>{ui.catalog[locale]}</Link>
        {Object.entries(departments).map(([code, label]) => {
          const href = '/departments/' + code
          return <Link key={code} href={pathFor(locale, href)} aria-current={raw === href ? 'page' : undefined}>{label[locale]}</Link>
        })}
        <Link className="nav-offers" href={pathFor(locale, '/offers')} aria-current={raw === '/offers' ? 'page' : undefined}>{ui.offers[locale]}</Link>
      </nav></div>
    </header>
  </>
}

export function StoreFooter({ locale }: { locale: Locale }) {
  return <footer className="store-footer"><div className="site-width footer-grid">
    <div><Wordmark locale={locale} variant="footer" /><p>{copy[locale].footer}</p></div>
    <nav aria-label={copy[locale].nav}>{Object.entries(departments).map(([code, label]) =>
      <Link key={code} href={pathFor(locale, '/departments/' + code)}>{label[locale]}</Link>)}</nav>
    <nav aria-label={ui.catalog[locale]}>
      <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>
      <Link href={pathFor(locale, '/offers')}>{ui.offers[locale]}</Link>
      <Link href={pathFor(locale, '/compare')}>{ui.compare[locale]}</Link>
      <Link href={pathFor(locale, '/bag')}>{ui.bag[locale]}</Link>
      <Link href={pathFor(locale, '/track')}>{locale === 'ar' ? 'تتبّع الطلب' : 'Track order'}</Link>
    </nav>
    <small>{SITE.names[locale]} © {new Date().getUTCFullYear()}</small>
  </div></footer>
}
