'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { SITE } from '@/config/site'
import { categories, departments } from '@/config/catalog'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { inStock, localized, sale } from '@/lib/catalog/rules'
import { createSearchHistory } from '@/lib/catalog/search-history'
import { cleanSearchQuery, searchKey, searchQueryLimit } from '@/lib/catalog/search-query'
import { requestSearch, type SearchResponse, type SearchResults } from '@/lib/catalog/search-request'
import type { Locale, TaxonomyRecord } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { Spinner } from '../shared/spinner'
import { EmptyState } from './empty-state'
import { CatalogEmptyState } from './catalog-empty-state'
import { ImagePlaceholder, StoreImage } from './store-image'
import { IconAction, StoreIcon } from './icons'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'

const history = createSearchHistory(() => localStorage, SITE.storageKey + ':recent-searches')
const copy = {
  en: {
    title: 'Search products and brands', close: 'Close search', clearInput: 'Clear search',
    recent: 'Recent searches', clear: 'Clear history',
    remove: 'Remove search', pending: 'Searching…',
    error: 'Could not load search results.', retry: 'Try again',
    all: 'View all results', available: 'Products', discover: 'Explore the store', offers: 'View matching offers',
    placeholder: 'Search products, brands, offers…',
  },
  ar: {
    title: 'ابحث عن المنتجات والعلامات التجارية', close: 'أغلق البحث', clearInput: 'امسح البحث',
    recent: 'عمليات البحث الأخيرة', clear: 'امسح السجل',
    remove: 'احذف البحث', pending: 'جارٍ البحث…',
    error: 'تعذّر تحميل نتائج البحث.', retry: 'حاول مرة أخرى',
    all: 'عرض كل النتائج', available: 'المنتجات', discover: 'استكشف المتجر', offers: 'عرض العروض المطابقة',
    placeholder: 'ابحث عن منتج أو عرض…',
  },
}

function activeQuery(value: string) {
  return searchKey(value) ? cleanSearchQuery(value) : ''
}

function HighlightedTitle({ text, query }: { text: string; query: string }) {
  const clean = query.trim()
  if (!clean) return <>{text}</>
  const index = text.toLocaleLowerCase().indexOf(clean.toLocaleLowerCase())
  if (index === -1) return <>{text}</>
  return <>
    {text.slice(0, index)}
    <mark className="search-match">{text.slice(index, index + clean.length)}</mark>
    {text.slice(index + clean.length)}
  </>
}

function SearchPreview({ item, locale, query, onNavigate }: {
  item: SearchResults['items'][number]; locale: Locale; query: string; onNavigate: () => void;
}) {
  const { product, variant } = item
  const photo = variant.images[0] ?? product.images[0]
  const href = pathFor(locale, '/products/' + product.slug) + '?' + new URLSearchParams({ v: variant.sku })
  return <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -4 }} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
    <Link href={href} prefetch={false} onClick={() => history.remember(query)} onNavigate={onNavigate}>
      <span className="search-result-image" data-department={product.department}>
        {photo ? <StoreImage src={photo.url} alt="" width={56} height={56} loading="eager" unoptimized /> : <ImagePlaceholder />}
      </span>
      <span className="search-result-copy"><strong><HighlightedTitle text={localized(product.title, locale)} query={query} /></strong>
        <small>{localized(product.typeLabel ?? categories[product.category]?.types[product.type], locale)} · {ui[inStock(variant) ? 'inStock' : 'soldOut'][locale]}</small>
      </span>
      <span className="search-result-price">
        {sale(variant) && <del><bdi>{money(variant.compareAt, locale)}</bdi></del>}
        <bdi>{money(variant.price, locale)}</bdi>
      </span>
    </Link>
  </motion.li>
}

export function SearchOverlay({ locale, navigation }: { locale: Locale; navigation?: TaxonomyRecord[] }) {
  const t = copy[locale]
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [opened, setOpened] = useState(false)
  const [text, setText] = useState('')
  const [composing, setComposing] = useState(false)
  const [recent, setRecent] = useState<string[]>([])
  const [received, setReceived] = useState<{ attempt: number; response: SearchResponse }>()
  const [attempt, setAttempt] = useState(0)
  const query = composing ? '' : activeQuery(text)
  const response = received?.attempt === attempt ? received.response : undefined
  const listing = pathFor(locale, '/products') + '?' + new URLSearchParams({ q: query })
  const items = response?.kind === 'results' ? response.data.items : []
  const offerItems = items.filter(item => sale(item.variant))
  const regularItems = items.filter(item => !sale(item.variant))
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const offerListing = pathFor(locale, '/offers') + '?' + new URLSearchParams({ q: query })

  useEffect(() => {
    if (opened && query) return requestSearch(query, response => setReceived({ attempt, response }))
  }, [opened, query, attempt])

  function positionPanel() {
    const anchor = trigger.current?.getBoundingClientRect()
    const element = dialog.current
    if (!anchor || !element) return
    const viewport = window.visualViewport
    const top = viewport?.offsetTop ?? 0
    const height = viewport?.height ?? window.innerHeight
    element.style.setProperty('--search-anchor-top', `${anchor.top}px`)
    element.style.setProperty('--search-viewport-top', `${top}px`)
    element.style.setProperty('--search-viewport-height', `${height}px`)
  }

  useEffect(() => {
    if (!opened) return
    const viewport = window.visualViewport
    window.addEventListener('resize', positionPanel)
    viewport?.addEventListener('resize', positionPanel)
    viewport?.addEventListener('scroll', positionPanel)
    return () => {
      window.removeEventListener('resize', positionPanel)
      viewport?.removeEventListener('resize', positionPanel)
      viewport?.removeEventListener('scroll', positionPanel)
    }
  }, [opened])

  function openPanel() {
    if (dialog.current?.open) return
    if (!opened) setRecent(history.read())
    positionPanel()
    showAnimatedDialog(dialog.current)
    setOpened(true)
    input.current?.focus({ preventScroll: true })
  }

  function closePanel() {
    if (dialog.current?.open) void closeAnimatedDialog(dialog.current)
    else setOpened(false)
  }

  function edit(value: string) {
    if (activeQuery(value) !== activeQuery(text)) setAttempt(previous => previous + 1)
    setText(value)
  }

  function finishSearch() {
    edit('')
    closePanel()
  }

  function suggestionItems() {
    if (!panel.current) return []
    return Array.from(panel.current.querySelectorAll<HTMLElement>('.search-discover a, .search-recent-query, .search-results a'))
  }

  return <div className="global-search">
    <Button ref={trigger} type="button" variant="secondary" className="search-trigger" aria-label={ui.search[locale]}
      aria-haspopup="dialog" aria-controls="store-search-dialog" aria-expanded={opened} onClick={openPanel}>
      <StoreIcon name="search" /><span>{ui.search[locale]}</span>
    </Button>
    <dialog ref={dialog} id="store-search-dialog" className="responsive-sheet search-dialog" aria-label={t.title}
      onClose={() => {
        setOpened(false)
        trigger.current?.focus({ preventScroll: true })
      }}
      onClick={event => {
        if (event.target === event.currentTarget) closePanel()
      }}
      onKeyDown={event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !composing && !event.nativeEvent.isComposing && opened) {
        event.preventDefault()
        event.stopPropagation()
        closePanel()
        return
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        const items = suggestionItems()
        if (!items.length) return
        const active = document.activeElement
        if (active === input.current && event.key === 'ArrowDown') {
          event.preventDefault()
          items[0]?.focus()
          return
        }
        const index = active instanceof HTMLElement ? items.indexOf(active) : -1
        if (index !== -1) {
          event.preventDefault()
          if (event.key === 'ArrowDown') items[Math.min(index + 1, items.length - 1)]?.focus()
          else if (index === 0) input.current?.focus()
          else items[index - 1]?.focus()
        }
      }
    }}>
      <div className="search-sheet">
      <div className="search-bar">
      <form className="search-form" role="search" onSubmit={event => {
        event.preventDefault()
        if (!query) return
        history.remember(query)
        finishSearch()
        router.push(listing)
      }}>
        <label htmlFor="store-search-input" className="visually-hidden">{t.title}</label>
        <StoreIcon name="search" />
        <input ref={input} id="store-search-input" type="search" dir="auto" name="q" autoComplete="off" enterKeyHint="search"
          aria-controls="store-search-suggestions"
          maxLength={searchQueryLimit} value={text} placeholder={t.placeholder}
          onChange={event => {
            edit(event.target.value)
          }}
          onCompositionStart={() => { setAttempt(previous => previous + 1); setComposing(true) }}
          onCompositionEnd={event => { edit(event.currentTarget.value); setComposing(false) }} />
        {text && <IconAction icon="close" label={t.clearInput} variant="quiet" className="search-close"
          onClick={() => {
            edit('')
            setRecent(history.read())
            input.current?.focus()
          }} />}
      </form>
      <IconAction icon="close" label={t.close} variant="quiet" className="search-dismiss" onClick={closePanel} />
      </div>
        <div ref={panel} id="store-search-suggestions" className="search-content" role="region" aria-label={t.title}>
          {!query && !composing && <>
            <section className="search-discover" aria-labelledby="search-discover-title">
              <h3 id="search-discover-title">{t.discover}</h3>
              <nav aria-labelledby="search-discover-title">
                {(navigation ?? Object.entries(departments).map(([code, label]) => ({ code, label, slug: code }))).map(row => [row.slug ?? row.code, row.label] as const).map(([key, label]) =>
                  <Link key={key} prefetch={false} onNavigate={finishSearch} href={pathFor(locale, '/departments/' + key)}>{label[locale]}</Link>)}
                <Link prefetch={false} onNavigate={finishSearch} href={pathFor(locale, '/offers')}>{ui.offers[locale]}</Link>
              </nav>
            </section>
            {recent.length > 0 && <section aria-labelledby="recent-searches">
            <div className="search-recent-heading"><h3 id="recent-searches">{t.recent}</h3>
              <Button type="button" className="secondary" onClick={() => { input.current?.focus(); setRecent(history.clear()) }}>{t.clear}</Button></div>
            <ul>{recent.map(value => <li className="search-recent-row" key={value}>
              <Button type="button" className="secondary search-recent-query" onClick={() => {
                edit(value)
                setRecent(history.remember(value))
                input.current?.focus()
              }}><bdi>{value}</bdi></Button>
              <IconAction icon="remove" className="search-close" label={t.remove + ' · ' + value} tooltip={t.remove} onClick={() => {
                input.current?.focus()
                setRecent(history.remove(value))
              }} />
            </li>)}</ul>
          </section>}
          </>}
          {query && (!response ? <div className="search-status"><Spinner label={t.pending} /></div> :
            response.kind === 'error' ? <div className="search-status"><EmptyState heading="h3" error variant="compact" title={t.error}
              action={<Button type="button" className="secondary" onClick={() => {
                input.current?.focus()
                setAttempt(previous => previous + 1)
              }}>{t.retry}</Button>} /></div> :
              !response.data.total ? <div className="search-status"><CatalogEmptyState locale={locale} variant="search-empty" query={query}
                onClearSearch={() => {
                  edit('')
                  setRecent(history.read())
                  input.current?.focus()
                }} /></div> :
                <p className="muted search-status" role="status"><bdi>{number.format(response.data.total)}</bdi> {ui.results[locale]}</p>)}
          {query && items.length > 0 && <>
            <section className="search-result-section" aria-labelledby="search-products-title">
              <h3 id="search-products-title">{t.available}</h3>
              <ul className="search-results">
                <AnimatePresence initial={false}>
                  {(regularItems.length ? regularItems : offerItems).map(item =>
                    <SearchPreview key={item.product.id} item={item} locale={locale} query={query} onNavigate={finishSearch} />)}
                </AnimatePresence>
              </ul>
            </section>
            {regularItems.length > 0 && offerItems.length > 0 && <section className="search-result-section" aria-labelledby="search-offers-title">
              <h3 id="search-offers-title">{ui.offers[locale]}</h3>
              <ul className="search-results search-offer-results">
                {offerItems.map(item => <SearchPreview key={item.product.id} item={item} locale={locale} query={query} onNavigate={finishSearch} />)}
              </ul>
            </section>}
          </>}
        </div>
        {query && items.length > 0 && <div className="search-footer">
          {offerItems.length > 0 && <Link href={offerListing} prefetch={false} onClick={() => history.remember(query)} onNavigate={finishSearch}>{t.offers}</Link>}
          <Link href={listing} prefetch={false} onClick={() => history.remember(query)} onNavigate={finishSearch}>{t.all}</Link>
        </div>}
      </div>
    </dialog>
  </div>
}
