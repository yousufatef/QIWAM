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
import { Button } from '@/components/shared/button'
import { IconAction, StoreIcon } from './icons'

const history = createSearchHistory(() => localStorage, SITE.storageKey + ':recent-searches')
const copy = {
  en: {
    title: 'Search products and brands', close: 'Close search', clearInput: 'Clear search',
    recent: 'Recent searches', clear: 'Clear history',
    remove: 'Remove search', empty: 'Enter a product, brand or category to search.', pending: 'Searching…',
    noResults: 'No products match this search.', error: 'Could not load search results.', retry: 'Try again',
    all: 'View all results', available: 'Matching products',
  },
  ar: {
    title: 'ابحث عن المنتجات والعلامات التجارية', close: 'أغلق البحث', clearInput: 'امسح البحث',
    recent: 'عمليات البحث الأخيرة', clear: 'امسح السجل',
    remove: 'احذف البحث', empty: 'أدخل اسم منتج أو علامة تجارية أو فئة للبحث.', pending: 'جارٍ البحث…',
    noResults: 'لا توجد منتجات مطابقة لهذا البحث.', error: 'تعذّر تحميل نتائج البحث.', retry: 'حاول مرة أخرى',
    all: 'عرض كل النتائج', available: 'نتائج البحث',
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

export function SearchOverlay({ locale }: { locale: Locale }) {
  const t = copy[locale]
  const router = useRouter()
  const container = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const suppressFocusOpen = useRef(false)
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
    if (!opened) return
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpened(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [opened])

  function openPanel() {
    if (!opened) setRecent(history.read())
    setOpened(true)
  }

  function closePanel() {
    setOpened(false)
  }

  function edit(value: string) {
    if (activeQuery(value) !== activeQuery(text)) setAttempt(previous => previous + 1)
    setText(value)
  }

  function suggestionItems() {
    if (!panel.current) return []
    return Array.from(panel.current.querySelectorAll<HTMLElement>('.search-recent-query, .search-results a'))
  }

  return <div ref={container} className="global-search" data-open={opened ? 'true' : undefined}
    onBlur={event => {
      if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget)) {
        closePanel()
      }
    }}
    onKeyDown={event => {
      if (event.key === 'Escape' && !event.defaultPrevented && !composing && !event.nativeEvent.isComposing && opened) {
        event.preventDefault()
        event.stopPropagation()
        closePanel()
        input.current?.focus({ preventScroll: true })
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
    <div className={opened ? 'search-bar search-bar--open' : 'search-bar'}>
      <form className="search-form" role="search" onSubmit={event => {
        event.preventDefault()
        if (!query) return
        history.remember(query)
        closePanel()
        router.push(listing)
      }}>
        <label htmlFor="store-search-input" className="visually-hidden">{t.title}</label>
        <StoreIcon name="search" />
        <input ref={input} id="store-search-input" type="search" dir="auto" name="q" autoComplete="off" enterKeyHint="search"
          role="combobox" aria-autocomplete="list" aria-expanded={opened} aria-controls="store-search-suggestions"
          maxLength={searchQueryLimit} value={text} placeholder={ui.search[locale]}
          onFocus={() => {
            if (suppressFocusOpen.current) {
              suppressFocusOpen.current = false
              return
            }
            openPanel()
          }}
          onClick={openPanel}
          onChange={event => {
            openPanel()
            edit(event.target.value)
          }}
          onCompositionStart={() => { setAttempt(previous => previous + 1); setComposing(true) }}
          onCompositionEnd={event => { edit(event.currentTarget.value); setComposing(false) }} />
        {(text || opened) && <IconAction icon="close" label={text ? t.clearInput : t.close} variant="quiet" className="search-close"
          onClick={() => {
            if (text) {
              edit('')
              setRecent(history.read())
              openPanel()
              input.current?.focus()
            } else {
              closePanel()
              suppressFocusOpen.current = true
              input.current?.focus({ preventScroll: true })
            }
          }} />}
      </form>
      {opened && <div ref={panel} id="store-search-suggestions" className="search-panel" role="region" aria-label={t.title}>
        <div className="search-content">
          {!query && !composing && (recent.length ? <section aria-labelledby="recent-searches">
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
          </section> : <p className="muted">{t.empty}</p>)}
          {query && <p className="muted search-status" role="status">
            {!response ? t.pending : response.kind === 'error' ? t.error : !response.data.total ? t.noResults :
              <>{t.available} <bdi>{response.data.total}</bdi></>}
          </p>}
          {query && response?.kind === 'error' && <Button type="button" className="secondary" onClick={() => {
            input.current?.focus()
            setAttempt(previous => previous + 1)
          }}>{t.retry}</Button>}
          {query && response?.kind === 'results' && response.data.total > 0 && <>
            <ul className="search-results">
              {response.data.items.map(({ product, variant }) => {
                const photo = variant.images[0] ?? product.images[0]
                const href = pathFor(locale, '/products/' + product.slug) + '?' + new URLSearchParams({ v: variant.sku })
                return <li key={product.id}>
                  <Link href={href} prefetch={false} onClick={() => history.remember(query)} onNavigate={closePanel}>
                    <span className="search-result-image" data-department={product.department}>
                      {photo ? <Image src={photo.url} alt="" width={56} height={56} unoptimized /> :
                        <span className="brand-mark" aria-hidden="true"><i /><i /><i /></span>}
                    </span>
                    <span><strong><HighlightedTitle text={localized(product.title, locale)} query={query} /></strong>
                      <small><bdi>{money(variant.price, locale)}</bdi> · {ui[inStock(variant) ? 'inStock' : 'soldOut'][locale]}</small></span>
                  </Link>
                </li>
              })}
            </ul>
            <Link className="button secondary" href={listing} prefetch={false} onClick={() => history.remember(query)} onNavigate={closePanel}>{t.all}</Link>
          </>}
        </div>
      </div>}
    </div>
  </div>
}
