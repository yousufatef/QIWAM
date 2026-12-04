'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { SITE } from '@/config/site'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { inStock, localized } from '@/lib/catalog/rules'
import { createSearchHistory } from '@/lib/catalog/search-history'
import { cleanSearchQuery, searchKey, searchQueryLimit } from '@/lib/catalog/search-query'
import { requestSearch, type SearchResponse } from '@/lib/catalog/search-request'
import type { Locale } from '@/lib/catalog/types'

const history = createSearchHistory(() => localStorage, SITE.storageKey + ':recent-searches')
const copy = {
  en: {
    title: 'Search products and brands', close: 'Close search', recent: 'Recent searches', clear: 'Clear history',
    remove: 'Remove search', empty: 'Enter a product, brand or category to search.', pending: 'Searching…',
    noResults: 'No products match this search.', error: 'Could not load search results.', retry: 'Try again',
    all: 'View all results', available: 'Matching products',
  },
  ar: {
    title: 'ابحث عن المنتجات والعلامات التجارية', close: 'أغلق البحث', recent: 'عمليات البحث الأخيرة', clear: 'امسح السجل',
    remove: 'احذف البحث', empty: 'أدخل اسم منتج أو علامة تجارية أو فئة للبحث.', pending: 'جارٍ البحث…',
    noResults: 'لا توجد منتجات مطابقة لهذا البحث.', error: 'تعذّر تحميل نتائج البحث.', retry: 'حاول مرة أخرى',
    all: 'عرض كل النتائج', available: 'نتائج البحث',
  },
}

function activeQuery(value: string) {
  return searchKey(value) ? cleanSearchQuery(value) : ''
}

export function SearchOverlay({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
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

  useEffect(() => {
    if (opened && query) return requestSearch(query, response => setReceived({ attempt, response }))
  }, [opened, query, attempt])

  useEffect(() => {
    const viewport = window.visualViewport
    const element = dialog.current
    if (!opened || !viewport || !element) return
    const resize = () => {
      if (viewport.scale === 1) element.style.setProperty('--search-viewport', viewport.height + 'px')
      else element.style.removeProperty('--search-viewport')
    }
    resize()
    viewport.addEventListener('resize', resize)
    return () => {
      viewport.removeEventListener('resize', resize)
      element.style.removeProperty('--search-viewport')
    }
  }, [opened])

  function open() {
    const element = dialog.current
    if (!element || element.open) return
    setText('')
    setComposing(false)
    setAttempt(previous => previous + 1)
    setRecent(history.read())
    setOpened(true)
    element.showModal()
    input.current?.focus()
  }

  function edit(value: string) {
    if (activeQuery(value) !== activeQuery(text)) setAttempt(previous => previous + 1)
    setText(value)
  }

  const close = () => dialog.current?.close()
  function closed() {
    if (dialog.current?.open) return
    setOpened(false)
    trigger.current?.focus({ preventScroll: true })
  }

  return <>
    <div className="global-search">
      <button ref={trigger} type="button" className="search-trigger" aria-label={t.title} aria-haspopup="dialog" aria-controls="store-search-dialog" onClick={open}>
        <span aria-hidden="true" className="search-icon" />
        <span className="search-trigger-full">{t.title}</span>
        <span className="search-trigger-compact">{ui.search[locale]}</span>
      </button>
    </div>
    <dialog ref={dialog} id="store-search-dialog" className="search-dialog" aria-labelledby="store-search-title" onClose={closed}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.defaultPrevented || composing || event.nativeEvent.isComposing ||
            !(event.target instanceof Element) || event.target.closest('dialog[open]') !== event.currentTarget) return
        // Search inputs can consume Escape to clear their value before the dialog receives a cancel event.
        event.preventDefault()
        event.stopPropagation()
        close()
      }}
      onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="search-panel">
        <div className="search-panel-heading">
          <h2 id="store-search-title">{t.title}</h2>
          <button type="button" className="secondary search-close" aria-label={t.close} onClick={close}>×</button>
        </div>
        <form className="search-form" role="search" onSubmit={event => {
          event.preventDefault()
          if (!query) return
          history.remember(query)
          close()
          router.push(listing)
        }}>
          <label htmlFor="store-search-input" className="visually-hidden">{t.title}</label>
          <input ref={input} id="store-search-input" type="search" dir="auto" name="q" autoComplete="off" enterKeyHint="search"
            maxLength={searchQueryLimit} value={text} placeholder={ui.search[locale]}
            onChange={event => edit(event.target.value)}
            onCompositionStart={() => { setAttempt(previous => previous + 1); setComposing(true) }}
            onCompositionEnd={event => { edit(event.currentTarget.value); setComposing(false) }} />
          <button type="submit" disabled={!query} aria-label={t.all}><span className="search-icon" aria-hidden="true" /></button>
        </form>
        <div className="search-content">
          {!query && !composing && (recent.length ? <section aria-labelledby="recent-searches">
            <div className="search-recent-heading"><h3 id="recent-searches">{t.recent}</h3>
              <button type="button" className="secondary" onClick={() => { input.current?.focus(); setRecent(history.clear()) }}>{t.clear}</button></div>
            <ul>{recent.map(value => <li className="search-recent-row" key={value}>
              <button type="button" className="secondary search-recent-query" onClick={() => {
                edit(value)
                setRecent(history.remember(value))
                input.current?.focus()
              }}><bdi>{value}</bdi></button>
              <button type="button" className="secondary search-close" aria-label={t.remove + ' · ' + value} onClick={() => {
                input.current?.focus()
                setRecent(history.remove(value))
              }}>×</button>
            </li>)}</ul>
          </section> : <p className="muted">{t.empty}</p>)}
          {query && <p className="muted search-status" role="status">
            {!response ? t.pending : response.kind === 'error' ? t.error : !response.data.total ? t.noResults :
              <>{t.available} <bdi>{response.data.total}</bdi></>}
          </p>}
          {query && response?.kind === 'error' && <button type="button" className="secondary" onClick={() => {
            input.current?.focus()
            setAttempt(previous => previous + 1)
          }}>{t.retry}</button>}
          {query && response?.kind === 'results' && response.data.total > 0 && <>
            <ul className="search-results">
              {response.data.items.map(({ product, variant }) => {
                const photo = variant.images[0] ?? product.images[0]
                const href = pathFor(locale, '/products/' + product.slug) + '?' + new URLSearchParams({ v: variant.sku })
                return <li key={product.id}>
                  <Link href={href} prefetch={false} onClick={() => history.remember(query)} onNavigate={close}>
                    <span className="search-result-image" data-department={product.department}>
                      {photo ? <Image src={photo.url} alt="" width={56} height={56} unoptimized /> :
                        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>}
                    </span>
                    <span><strong>{localized(product.title, locale)}</strong>
                      <small><bdi>{money(variant.price, locale)}</bdi> · {ui[inStock(variant) ? 'inStock' : 'soldOut'][locale]}</small></span>
                  </Link>
                </li>
              })}
            </ul>
            <Link className="button secondary" href={listing} prefetch={false} onClick={() => history.remember(query)} onNavigate={close}>{t.all}</Link>
          </>}
        </div>
      </div>
    </dialog>
  </>
}
