'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { SITE } from '@/config/site'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { createMutationQueue } from '@/lib/catalog/bag-queue'
import type { Copy, Locale } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { IconAction } from './icons'
import { DeliveryEstimate } from './delivery-estimate'
import { useStoreActionToast, useTransientSuccess } from './action-feedback'

type Line = { kind: 'variant'; id: string; qty: number; slug: string; sku: string; title: Copy; price: number; option?: Copy }
type Selection = Pick<Line, 'id' | 'qty' | 'kind'>
type Validation = { refreshed: Line[]; removed: string[] }
type Action = { type: 'add'; id: string; quantity: number; expectedPrice: number } |
  { type: 'set'; id: string; quantity: number } | { type: 'remove'; id: string } | { type: 'check' }

const key = SITE.storageKey + ':bag'
const eventName = key + ':change'
const enqueue = createMutationQueue()
const DrawerContext = createContext<(() => void) | undefined>(undefined)
const drawerId = 'shopping-bag-drawer'
const copy = {
  en: { subtotal: 'Subtotal', quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity',
    changed: 'The bag was updated to match current prices and availability.', checking: 'Checking availability…',
    close: 'Close bag', view: 'View bag', full: 'Open full bag', removed: 'Item removed from your bag.', updated: 'Quantity updated.' },
  ar: { subtotal: 'المجموع الفرعي', quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية',
    changed: 'تم تحديث الحقيبة حسب الأسعار والتوفر الحاليين.', checking: 'جارٍ التحقق من التوفر…',
    close: 'أغلق الحقيبة', view: 'عرض الحقيبة', full: 'افتح صفحة الحقيبة', removed: 'تمت إزالة المنتج من حقيبتك.', updated: 'تم تحديث الكمية.' },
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
      return before?.qty !== line.qty || (price !== undefined && price !== line.price) ||
        (action.type === 'add' && action.id === line.id && action.expectedPrice !== line.price)
    }) || (requested !== undefined && received !== requested)
    store(result.refreshed)
    return { adjusted, accepted: action.type !== 'add' || (received ?? 0) > (previous ?? 0) }
  }
  return enqueue(async () => navigator.locks ? await navigator.locks.request(key, commit) : commit())
}

let checkingBag: ReturnType<typeof mutate> | undefined

export function revalidateBag() {
  checkingBag ??= mutate({ type: 'check' }).finally(() => { checkingBag = undefined })
  return checkingBag
}

export function BagLink({ locale }: { locale: Locale }) {
  const count = useBagLines().reduce((sum, line) => sum + line.qty, 0)
  const open = useContext(DrawerContext)
  const label = ui.bag[locale]
  const countLabel = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(count)
  const actionLabel = `${label} (${countLabel})`
  return open ? <IconAction icon="shopping-bag" label={actionLabel} tooltip={label} variant="quiet" className="header-icon-action bag-nav"
    aria-haspopup="dialog" aria-controls={drawerId} badge={countLabel} badgeClassName="header-icon-count" onClick={open} /> :
    <IconAction icon="shopping-bag" label={actionLabel} tooltip={label} href={pathFor(locale, '/bag')} variant="quiet"
      className="header-icon-action bag-nav" badge={countLabel} badgeClassName="header-icon-count" />
}

export function BagDrawerProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [opened, setOpened] = useState(false)
  const pathname = usePathname()
  useEffect(() => { dialog.current?.close() }, [pathname])
  function open() {
    const element = dialog.current
    if (!element || element.open) return
    element.showModal()
    setOpened(true)
  }
  const close = () => dialog.current?.close()
  return <DrawerContext.Provider value={open}>
    {children}
    <dialog ref={dialog} id={drawerId} aria-labelledby="bag-drawer-title" className="bag-drawer"
      onClose={() => setOpened(false)} onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="bag-drawer-panel">
        <header className="bag-drawer-header"><h2 id="bag-drawer-title">{ui.bag[locale]}</h2>
          <IconAction icon="close" label={copy[locale].close} onClick={close} /></header>
        {opened && <Bag locale={locale} closeDrawer={close} />}
      </div>
    </dialog>
  </DrawerContext.Provider>
}

export function useBagAdd(locale: Locale, variantId: string, price: number, quantity: number) {
  const [feedback, setFeedback] = useState<{ message: string; added: boolean }>()
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  async function add() {
    if (pending.current) return undefined
    pending.current = true
    setBusy(true)
    setFeedback(undefined)
    try {
      const result = await mutate({ type: 'add', id: variantId, quantity, expectedPrice: price })
      const message = !result.accepted ? ui.unavailableQty[locale] : result.adjusted ? copy[locale].changed : ui.added[locale]
      setFeedback({ added: result.accepted, message })
      return { accepted: result.accepted, adjusted: result.adjusted, message }
    } catch {
      const message = ui.cartError[locale]
      setFeedback({ added: false, message })
      return { accepted: false, adjusted: false, message }
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return { add, busy, feedback }
}

export function BagAddFeedback({ feedback, locale }: { feedback?: { message: string; added: boolean }; locale: Locale }) {
  const open = useContext(DrawerContext)
  return <div className="purchase-feedback">
    <span role="status">{feedback?.message}</span>
    {feedback?.added && (open ?
      <Button type="button" className="bag-text-action" onClick={open} aria-haspopup="dialog">{copy[locale].view}</Button> :
      <Link href={pathFor(locale, '/bag')} prefetch={false}>{copy[locale].view}</Link>)}
  </div>
}

export function QuickAdd({ locale, variantId, price, iconOnly = false, productTitle }: {
  locale: Locale; variantId: string; price: number; iconOnly?: boolean; productTitle?: string;
}) {
  const { add, busy, feedback } = useBagAdd(locale, variantId, price, 1)
  const notify = useStoreActionToast()
  const { success, showSuccess, reset } = useTransientSuccess()
  const label = ui.addToBag[locale] + (productTitle ? ' · ' + productTitle : '')
  const loadingLabel = locale === 'ar' ? 'جارٍ الإضافة…' : 'Adding…'
  async function addToBag() {
    if (busy) return
    reset()
    const outcome = await add()
    if (!iconOnly || !outcome) return
    if (outcome.accepted) {
      showSuccess()
      notify(outcome.message)
    } else notify(outcome.message, 'error')
  }
  return <div className={'add-control' + (iconOnly ? ' add-control--icon' : '')}>
    {iconOnly ? <IconAction icon="shopping-bag" label={label} tooltip={ui.addToBag[locale]} variant="primary"
      loading={busy} success={success} disabled={busy || success} onClick={() => { void addToBag() }} /> :
      <Button type="button" aria-label={label} aria-busy={busy || undefined} onClick={() => { void addToBag() }} disabled={busy}>
        {busy ? <Spinner label={loadingLabel} showLabel={false} className="q-spinner--button" /> : ui.addToBag[locale]}
      </Button>}
    {!iconOnly && <BagAddFeedback feedback={feedback} locale={locale} />}
  </div>
}
export function Bag({ locale, closeDrawer }: { locale: Locale; closeDrawer?: () => void }) {
  const lines = useBagLines()
  const t = copy[locale]
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(true)
  const status = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    let cancelled = false
    revalidateBag().then(result => {
      if (!cancelled && result.adjusted) setNotice(t.changed)
    }).catch(() => { if (!cancelled) setNotice(ui.cartError[locale]) })
      .finally(() => { if (!cancelled) setBusy(false) })
    return () => { cancelled = true }
  }, [locale, t.changed])
  async function update(action: Exclude<Action, { type: 'add' }>) {
    const focused = document.activeElement
    setBusy(true)
    try {
      const result = await (action.type === 'check' ? revalidateBag() : mutate(action))
      const messages = { check: ui.bagRefreshed[locale], remove: t.removed, set: t.updated }
      setNotice(result.adjusted ? t.changed : messages[action.type])
    } catch { setNotice(ui.cartError[locale]) }
    finally {
      setBusy(false)
      requestAnimationFrame(() => { if (focused && !focused.isConnected) status.current?.focus() })
    }
  }
  return <div className="stack">
    {!closeDrawer && <h1>{ui.bag[locale]}</h1>}
    <p ref={status} tabIndex={-1} role={busy ? undefined : 'status'} className="muted bag-status">
      {busy ? <Spinner label={t.checking} showLabel={false} /> : notice}
    </p>
    {!lines.length ? <div className="empty-state"><p>{ui.emptyBag[locale]}</p>
      <Link className="button" href={pathFor(locale, '/products')} onNavigate={closeDrawer}>{ui.catalog[locale]}</Link></div> :
      <div className="bag-layout">
        <div className="stack">{lines.map(line => <article className="panel bag-line" key={line.id}>
          <div><h2><Link onNavigate={closeDrawer} href={pathFor(locale, '/products/' + line.slug) + '?' + new URLSearchParams({ v: line.sku, qty: String(line.qty) })}>{line.title[locale] || line.title.en}</Link></h2>
            <small>{line.option?.[locale] || line.option?.en || <bdi>{line.sku}</bdi>} · <bdi>{money(line.price, locale)}</bdi></small></div>
          <strong><bdi>{money(line.price * line.qty, locale)}</bdi></strong>
          <div className="quantity bag-quantity" role="group" aria-label={t.quantity + ' ' + (line.title[locale] || line.title.en)}>
            <IconAction icon="minus" label={t.decrease} disabled={busy || line.qty <= 1}
              onClick={() => update({ type: 'set', id: line.id, quantity: line.qty - 1 })} />
            <output>{line.qty}</output>
            <IconAction icon="add" label={t.increase} disabled={busy || line.qty >= 20}
              onClick={() => update({ type: 'set', id: line.id, quantity: line.qty + 1 })} />
          </div>
          <Button type="button" className="secondary bag-remove" disabled={busy}
            onClick={() => update({ type: 'remove', id: line.id })}>{ui.removeFromBag[locale]}</Button>
        </article>)}</div>
        <aside className="panel bag-summary"><h2>{t.subtotal}</h2><strong>{money(lines.reduce((sum, line) => sum + line.price * line.qty, 0), locale)}</strong>
          <DeliveryEstimate lines={lines} locale={locale} />
          <Link className="button" href={pathFor(locale, '/checkout')} onNavigate={closeDrawer}>{locale === 'ar' ? 'إتمام الطلب' : 'Checkout'}</Link>
          <Button className="secondary" type="button" disabled={busy} onClick={() => update({ type: 'check' })}>{ui.refreshBag[locale]}</Button>
          <Link href={pathFor(locale, closeDrawer ? '/bag' : '/products')} onNavigate={closeDrawer}>{closeDrawer ? t.full : ui.catalog[locale]}</Link>
        </aside>
      </div>}
  </div>
}
