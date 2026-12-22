'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { SITE } from '@/config/site'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { createMutationQueue } from '@/lib/catalog/bag-queue'
import type { Copy, Locale } from '@/lib/catalog/types'
import type { DeliveryZone } from '@/lib/commerce'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { IconAction } from './icons'
import { CompareThumbnail } from './compare-thumbnail'
import { DeliveryEstimate, requestDeliveryZones } from './delivery-estimate'
import { StoreNotice, useStoreActionToast, useTransientSuccess } from './action-feedback'
import { EmptyState } from './empty-state'
import { CartSkeleton } from './loading-state'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'

type Line = { kind: 'variant'; id: string; qty: number; slug: string; sku: string; title: Copy; price: number;
  option?: Copy; thumbnail?: string; maxQuantity?: number }
type Selection = Pick<Line, 'id' | 'qty' | 'kind'>
type Validation = { refreshed: Line[]; removed: string[] }
type Action = { type: 'add'; id: string; quantity: number; expectedPrice: number } |
  { type: 'set'; id: string; quantity: number } | { type: 'remove'; id: string } | { type: 'check' }
type PendingOperation = 'increase' | 'decrease' | 'remove'
type UpdateRequest = { type: 'set'; id: string; quantity: number; operation: 'increase' | 'decrease' } |
  { type: 'remove'; id: string } | { type: 'check' }

const key = SITE.storageKey + ':bag'
const eventName = key + ':change'
const enqueue = createMutationQueue()
const DrawerContext = createContext<(() => void) | undefined>(undefined)
const drawerId = 'shopping-bag-drawer'
const copy = {
  en: { title: 'Shopping Bag', subtotal: 'Subtotal', quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity',
    changed: 'The bag was updated to match current prices and availability.', checking: 'Checking availability…',
    close: 'Close shopping bag', view: 'View bag', full: 'Open full bag', removed: 'Item removed from your bag.',
    updated: 'Quantity updated.', each: 'each', openingCheckout: 'Opening checkout…' },
  ar: { title: 'حقيبة التسوق', subtotal: 'المجموع الفرعي', quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية',
    changed: 'تم تحديث الحقيبة حسب الأسعار والتوفر الحاليين.', checking: 'جارٍ التحقق من التوفر…',
    close: 'أغلق حقيبة التسوق', view: 'عرض الحقيبة', full: 'افتح صفحة الحقيبة', removed: 'تمت إزالة المنتج من حقيبتك.',
    updated: 'تم تحديث الكمية.', each: 'للوحدة', openingCheckout: 'جارٍ فتح صفحة إتمام الطلب…' },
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
  const lines = useBagLines()
  const itemCount = lines.reduce((sum, line) => sum + line.qty, 0)
  const count = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(itemCount)
  const countDescription = locale === 'ar' ?
    count + ' ' + (itemCount === 1 ? 'عنصر' : itemCount === 2 ? 'عنصران' : 'عناصر') :
    count + ' ' + (itemCount === 1 ? 'item' : 'items')
  useEffect(() => { if (dialog.current?.open) void closeAnimatedDialog(dialog.current) }, [pathname])
  function open() {
    const element = dialog.current
    if (!element || element.open) return
    showAnimatedDialog(element)
    setOpened(true)
  }
  const close = () => { void closeAnimatedDialog(dialog.current) }
  return <DrawerContext.Provider value={open}>
    {children}
    <dialog ref={dialog} id={drawerId} aria-labelledby="bag-drawer-title" className="bag-drawer"
      onClose={() => setOpened(false)} onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="bag-drawer-panel">
        <header className="bag-drawer-header"><div className="bag-drawer-heading">
          <h2 id="bag-drawer-title">{copy[locale].title}</h2>
          <span className="bag-drawer-count" aria-label={countDescription}>{count}</span>
        </div>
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

export function BagAddFeedback({ feedback, locale, inBag }: {
  feedback?: { message: string; added: boolean }; locale: Locale; inBag?: boolean;
}) {
  const open = useContext(DrawerContext)
  const message = feedback?.added && inBag === false ? undefined : feedback?.message
  return <div className="purchase-feedback">
    <span role="status">{message ?? (inBag && (locale === 'ar' ? 'في حقيبتك' : 'In your bag'))}</span>
    {(inBag ?? feedback?.added) && (open ?
      <Button type="button" className="bag-text-action" onClick={open} aria-haspopup="dialog">{copy[locale].view}</Button> :
      <Link href={pathFor(locale, '/bag')} prefetch={false}>{copy[locale].view}</Link>)}
  </div>
}

export function QuickAdd({ locale, variantId, price, iconOnly = false, productTitle, buttonText, inBag }: {
  locale: Locale; variantId: string; price: number; iconOnly?: boolean; productTitle?: string; buttonText?: string; inBag?: boolean;
}) {
  const { add, busy, feedback } = useBagAdd(locale, variantId, price, 1)
  const notify = useStoreActionToast()
  const { success, showSuccess, reset } = useTransientSuccess()
  const label = (buttonText ?? ui.addToBag[locale]) + (productTitle ? ' · ' + productTitle : '')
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
      loading={busy} success={success} disabled={busy} onClick={() => { void addToBag() }} /> :
      <Button type="button" aria-label={label} aria-busy={busy || undefined} onClick={() => { void addToBag() }} disabled={busy}>
        {busy ? <Spinner label={loadingLabel} showLabel={false} className="q-spinner--button" /> : buttonText ?? ui.addToBag[locale]}
      </Button>}
    {!iconOnly && <BagAddFeedback feedback={feedback} locale={locale} inBag={inBag} />}
  </div>
}
export function Bag({ locale, closeDrawer }: { locale: Locale; closeDrawer?: () => void }) {
  const lines = useBagLines()
  const t = copy[locale]
  const [notice, setNotice] = useState<{ message: string; role: 'status' | 'alert' }>()
  const [refreshing, setRefreshing] = useState(true)
  const [initializing, setInitializing] = useState(true)
  const [initialZones, setInitialZones] = useState<DeliveryZone[] | null>()
  const [pending, setPending] = useState<Map<string, PendingOperation>>(new Map())
  const refreshingRef = useRef(true)
  const pendingRef = useRef(new Map<string, PendingOperation>())
  const status = useRef<HTMLParagraphElement>(null)
  const checkoutPending = useRef(false)
  const [openingCheckout, setOpeningCheckout] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    refreshingRef.current = true
    const zones = parse(snapshot()).length
      ? requestDeliveryZones(controller.signal).catch(() => null) : Promise.resolve(undefined)
    const validation = revalidateBag().then(result => {
      if (result.adjusted) return { message: t.changed, role: 'status' } as const
    }).catch(() => ({ message: ui.cartError[locale], role: 'alert' } as const))
    void Promise.all([validation, zones]).then(([message, available]) => {
      if (controller.signal.aborted) return
      setInitialZones(available)
      setNotice(message)
      refreshingRef.current = false
      setRefreshing(false)
      setInitializing(false)
    })
    return () => controller.abort()
  }, [locale, t.changed])
  async function update(request: UpdateRequest) {
    if (request.type === 'check') {
      if (refreshingRef.current) return
      refreshingRef.current = true
      setRefreshing(true)
    } else {
      if (pendingRef.current.has(request.id)) return
      const operation = request.type === 'set' ? request.operation : 'remove'
      pendingRef.current.set(request.id, operation)
      setPending(new Map(pendingRef.current))
    }
    const focused = document.activeElement
    setNotice(undefined)
    const action: Exclude<Action, { type: 'add' }> = request.type === 'set' ?
      { type: 'set', id: request.id, quantity: request.quantity } : request
    try {
      const result = await (action.type === 'check' ? revalidateBag() : mutate(action))
      const messages = { check: ui.bagRefreshed[locale], remove: t.removed, set: t.updated }
      setNotice({ message: result.adjusted ? t.changed : messages[action.type], role: 'status' })
    } catch { setNotice({ message: ui.cartError[locale], role: 'alert' }) }
    finally {
      if (request.type === 'check') {
        refreshingRef.current = false
        setRefreshing(false)
      } else {
        pendingRef.current.delete(request.id)
        setPending(new Map(pendingRef.current))
      }
      requestAnimationFrame(() => { if (focused && !focused.isConnected) status.current?.focus() })
    }
  }
  function beginCheckout(event: { preventDefault: () => void }) {
    if (checkoutPending.current || refreshingRef.current || pendingRef.current.size) {
      event.preventDefault()
      return
    }
    checkoutPending.current = true
    setOpeningCheckout(true)
    closeDrawer?.()
  }
  return <div className={'stack bag-content' + (closeDrawer ? ' bag-content--drawer' : '')}>
    {!closeDrawer && <h1>{ui.bag[locale]}</h1>}
    <StoreNotice ref={status} focusable error={notice?.role === 'alert'} className="bag-status">{notice?.message}</StoreNotice>
    {initializing ? <CartSkeleton count={lines.length} drawer={Boolean(closeDrawer)} label={t.checking} /> :
      !lines.length ? <EmptyState icon="shopping-bag" title={ui.emptyBag[locale]}
        action={<Link className="button" href={pathFor(locale, '/products')} onNavigate={closeDrawer}>{ui.catalog[locale]}</Link>} /> :
      <div className={'bag-layout' + (closeDrawer ? ' bag-layout--drawer' : '')}>
        <div className="stack bag-line-list">{lines.map(line => {
          const title = line.title[locale] || line.title.en
          const rowPending = pending.has(line.id)
          const option = line.option?.[locale] || line.option?.en
          return <article className={'panel bag-line' + (closeDrawer ? ' bag-line--drawer' : '')} key={line.id}>
            <div className="bag-line-main">
              <CompareThumbnail src={line.thumbnail} />
              <div className="bag-product-copy">
                <h2><Link onNavigate={closeDrawer} href={pathFor(locale, '/products/' + line.slug) + '?' + new URLSearchParams({ v: line.sku, qty: String(line.qty) })}>{title}</Link></h2>
                {option && <small>{option}</small>}
              </div>
              <div className="bag-line-price">
                <strong><bdi>{money(line.price * line.qty, locale)}</bdi></strong>
                {line.qty > 1 && <small><bdi>{money(line.price, locale)}</bdi> · {t.each}</small>}
              </div>
            </div>
            <div className="bag-line-controls">
              <div className="quantity bag-quantity" role="group" aria-label={t.quantity + ' · ' + title}>
                <IconAction icon="minus" label={t.decrease + ' · ' + title} loading={pending.get(line.id) === 'decrease'}
                  disabled={refreshing || rowPending || line.qty <= 1}
                  onClick={() => update({ type: 'set', id: line.id, quantity: line.qty - 1, operation: 'decrease' })} />
                <output>{line.qty}</output>
                <IconAction icon="add" label={t.increase + ' · ' + title} loading={pending.get(line.id) === 'increase'}
                  disabled={refreshing || rowPending || line.qty >= (line.maxQuantity ?? 20)}
                  onClick={() => update({ type: 'set', id: line.id, quantity: line.qty + 1, operation: 'increase' })} />
              </div>
              <IconAction icon="remove" label={ui.removeFromBag[locale] + ' · ' + title}
                tooltip={ui.removeFromBag[locale]} variant="quiet" className="bag-remove"
                loading={pending.get(line.id) === 'remove'} disabled={refreshing || rowPending}
                onClick={() => update({ type: 'remove', id: line.id })} />
            </div>
          </article>
        })}</div>
        <aside className={'panel bag-summary' + (closeDrawer ? ' bag-summary--drawer' : '')}>
          <h2>{locale === 'ar' ? 'ملخص الطلب' : 'Order summary'}</h2>
          <div className="bag-subtotal">
            <div><span>{t.subtotal}</span>
              <strong><bdi>{money(lines.reduce((sum, line) => sum + line.price * line.qty, 0), locale)}</bdi></strong>
            </div>
            {closeDrawer && <IconAction icon="refresh" label={ui.refreshBag[locale]} loading={refreshing}
              disabled={refreshing || pending.size > 0} onClick={() => update({ type: 'check' })} />}
          </div>
          <DeliveryEstimate lines={lines} locale={locale} initialZones={initialZones} />
          <Link className="button bag-checkout" href={pathFor(locale, '/checkout')}
            aria-busy={openingCheckout || undefined} aria-disabled={openingCheckout || refreshing || pending.size > 0 || undefined}
            onNavigate={beginCheckout}>
            {openingCheckout ? <><Spinner label={t.openingCheckout} showLabel={false} className="q-spinner--button" />{t.openingCheckout}</> :
              (locale === 'ar' ? 'إتمام الطلب' : 'Checkout')}
          </Link>
          {!closeDrawer && <Button className="secondary" type="button" loading={refreshing} disabled={pending.size > 0}
            onClick={() => update({ type: 'check' })}>{ui.refreshBag[locale]}</Button>}
          <Link className="bag-full-link" href={pathFor(locale, closeDrawer ? '/bag' : '/products')}
            onNavigate={closeDrawer}>{closeDrawer ? t.full : ui.catalog[locale]}</Link>
        </aside>
      </div>}
  </div>
}
