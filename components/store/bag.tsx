'use client'

import Link from 'next/link'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { SITE } from '@/config/site'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { createMutationQueue } from '@/lib/catalog/bag-queue'
import type { Copy, Locale } from '@/lib/catalog/types'

type Line = { kind: 'variant'; id: string; qty: number; slug: string; sku: string; title: Copy; price: number }
type Selection = Pick<Line, 'id' | 'qty' | 'kind'>
type Validation = { refreshed: Line[]; removed: string[] }
type Action = { type: 'add' | 'set'; id: string; quantity: number } | { type: 'remove'; id: string } | { type: 'check' }

const key = SITE.storageKey + ':bag'
const eventName = key + ':change'
const enqueue = createMutationQueue()
const copy = {
  en: { subtotal: 'Subtotal', quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity', changed: 'The bag was updated to match current prices and availability.', checking: 'Checking availability…' },
  ar: { subtotal: 'المجموع الفرعي', quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية', changed: 'تم تحديث الحقيبة حسب الأسعار والتوفر الحاليين.', checking: 'جارٍ التحقق من التوفر…' },
}

function snapshot() {
  try { return localStorage.getItem(key) ?? '[]' } catch { return '[]' }
}
function parse(value: string): Line[] {
  try {
    const lines: unknown = JSON.parse(value)
    return Array.isArray(lines) ? lines.filter(line => line && line.kind === 'variant' && typeof line.id === 'string' &&
      typeof line.slug === 'string' && typeof line.sku === 'string' && typeof line.title?.en === 'string' &&
      Number.isInteger(line.qty) && line.qty >= 1 && line.qty <= 20 && typeof line.price === 'number') : []
  } catch { return [] }
}
function subscribe(fn: () => void) {
  window.addEventListener(eventName, fn)
  window.addEventListener('storage', fn)
  return () => { window.removeEventListener(eventName, fn); window.removeEventListener('storage', fn) }
}
export function useBagLines() {
  return parse(useSyncExternalStore(subscribe, snapshot, () => '[]'))
}
export async function removePurchased(lines: Array<{ id: string; qty: number }>) {
  const purchased = new Map(lines.map(line => [line.id, line.qty]))
  const commit = () => store(parse(snapshot()).flatMap(line => {
    const qty = line.qty - (purchased.get(line.id) ?? 0)
    return qty > 0 ? [{ ...line, qty }] : []
  }))
  await enqueue(async () => navigator.locks ? await navigator.locks.request(key, commit) : commit())
}
function store(lines: Line[]) {
  localStorage.setItem(key, JSON.stringify(lines))
  window.dispatchEvent(new Event(eventName))
}
async function validate(lines: Selection[]): Promise<Validation> {
  const response = await fetch('/api/cart/validate', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lines: lines.map(({ id, qty, kind }) => ({ id, qty, kind })) }),
  })
  if (!response.ok) throw new Error('CART_VALIDATION_FAILED')
  return response.json() as Promise<Validation>
}
function mutate(action: Action) {
  async function commit() {
    const current = parse(snapshot())
    if (action.type === 'remove') {
      store(current.filter(line => line.id !== action.id))
      return { adjusted: false, accepted: true }
    }
    const previous = action.type === 'check' ? undefined : current.find(line => line.id === action.id)?.qty ?? 0
    let requested: number | undefined
    let proposed: Selection[] = current
    if (action.type !== 'check') {
      if (action.type === 'set' && !previous) return { adjusted: true, accepted: false }
      requested = action.type === 'add' ? (previous ?? 0) + action.quantity : action.quantity
      const updated: Selection = { id: action.id, kind: 'variant', qty: Math.min(20, Math.max(1, requested)) }
      proposed = previous ? current.map(line => line.id === action.id ? updated : line) : [...current, updated]
    }
    if (!proposed.length) return { adjusted: false, accepted: true }
    const result = await validate(proposed)
    const received = action.type === 'check' ? undefined : result.refreshed.find(line => line.id === action.id)?.qty ?? 0
    const adjusted = result.removed.length > 0 || result.refreshed.some(line => {
      const before = proposed.find(item => item.id === line.id)
      const price = current.find(item => item.id === line.id)?.price
      return before?.qty !== line.qty || (price !== undefined && price !== line.price)
    }) || (requested !== undefined && received !== requested)
    store(result.refreshed)
    return { adjusted, accepted: action.type !== 'add' || (received ?? 0) > (previous ?? 0) }
  }
  return enqueue(async () => navigator.locks ? await navigator.locks.request(key, commit) : commit())
}

export function revalidateBag() {
  return mutate({ type: 'check' })
}

export function BagLink({ locale }: { locale: Locale }) {
  const count = useBagLines().reduce((sum, line) => sum + line.qty, 0)
  return <Link className="bag-nav" href={pathFor(locale, '/bag')}>{ui.bag[locale]} <span>{count}</span></Link>
}

export function QuickAdd({ locale, variantId, quantity = 1 }: { locale: Locale; variantId: string; quantity?: number }) {
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  async function add() {
    if (busy) return
    setBusy(true)
    try {
      const result = await mutate({ type: 'add', id: variantId, quantity })
      setNotice(!result.accepted ? ui.unavailableQty[locale] : result.adjusted ? copy[locale].changed : ui.added[locale])
    } catch { setNotice(ui.cartError[locale]) }
    finally { setBusy(false) }
  }
  return <div className="add-control"><button type="button" onClick={add} disabled={busy}>{ui.addToBag[locale]}</button>
    <span role="status">{notice}</span></div>
}

export function Bag({ locale }: { locale: Locale }) {
  const lines = useBagLines()
  const t = copy[locale]
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let cancelled = false
    revalidateBag().then(result => {
      if (!cancelled && result.adjusted) setNotice(t.changed)
    }).catch(() => { if (!cancelled) setNotice(ui.cartError[locale]) })
    return () => { cancelled = true }
  }, [locale, t.changed])
  async function update(action: Action) {
    setBusy(true)
    try {
      const result = await mutate(action)
      setNotice(result.adjusted ? t.changed : action.type === 'check' ? ui.bagRefreshed[locale] : '')
    } catch { setNotice(ui.cartError[locale]) }
    finally { setBusy(false) }
  }
  return <div className="stack">
    <h1>{ui.bag[locale]}</h1>
    <p role="status" className="muted bag-status">{busy ? t.checking : notice}</p>
    {!lines.length ? <div className="empty-state"><p>{ui.emptyBag[locale]}</p>
      <Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link></div> :
      <div className="bag-layout">
        <div className="stack">{lines.map(line => <article className="panel bag-line" key={line.id}>
          <div><h2><Link href={pathFor(locale, '/products/' + line.slug) + '?v=' + encodeURIComponent(line.sku)}>{line.title[locale] || line.title.en}</Link></h2>
            <small><bdi>{line.sku}</bdi> · {money(line.price, locale)}</small></div>
          <strong>{money(line.price * line.qty, locale)}</strong>
          <div className="quantity bag-quantity" role="group" aria-label={t.quantity + ' ' + (line.title[locale] || line.title.en)}>
            <button type="button" className="secondary" aria-label={t.decrease} disabled={busy || line.qty <= 1}
              onClick={() => update({ type: 'set', id: line.id, quantity: line.qty - 1 })}>−</button>
            <output>{line.qty}</output>
            <button type="button" className="secondary" aria-label={t.increase} disabled={busy || line.qty >= 20}
              onClick={() => update({ type: 'set', id: line.id, quantity: line.qty + 1 })}>+</button>
          </div>
          <button type="button" className="secondary bag-remove" disabled={busy}
            onClick={() => update({ type: 'remove', id: line.id })}>{ui.removeFromBag[locale]}</button>
        </article>)}</div>
        <aside className="panel bag-summary"><h2>{t.subtotal}</h2><strong>{money(lines.reduce((sum, line) => sum + line.price * line.qty, 0), locale)}</strong>
          <Link className="button" href={pathFor(locale, '/checkout')}>{locale === 'ar' ? 'إتمام الطلب' : 'Checkout'}</Link>
          <button className="secondary" type="button" disabled={busy} onClick={() => update({ type: 'check' })}>{ui.refreshBag[locale]}</button>
          <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>
        </aside>
      </div>}
  </div>
}
