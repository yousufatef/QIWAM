'use client'

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { statusLabels, transitions, type Status } from '@/lib/commerce'
import { StoreIcon } from '@/components/store/icons'
import { Button } from '@/components/shared/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/shared/dashboard-overlays'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { CatalogDialog, useCatalogText } from './catalog-actions'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { adminCopy, type AdminLocale } from './copy'
import { OrderStatus } from './order-status'
import { useAdminCopy, useAdminLocale } from './navigation'
import { request } from './shared'

const OrderSheetDirty = createContext<(dirty: boolean) => void>(() => {})
const subscribeToBody = () => () => {}
export function useOrderSheetDirty() { return useContext(OrderSheetDirty) }

export function OrderSheet({ number, closeHref, children }: { number: string; closeHref: string; children: ReactNode }) {
  const router = useRouter()
  const t = useCatalogText()
  const locale = useAdminLocale()
  const [dirty, setDirty] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const body = useSyncExternalStore(subscribeToBody, () => document.body, () => null)
  const id = useId()
  const sheet = useRef<HTMLElement>(null)
  const close = useCallback(() => router.replace(closeHref, { scroll: false }), [router, closeHref])
  const requestClose = useCallback(() => { if (dirty) setConfirmDiscard(true); else close() }, [dirty, close])
  const requestCloseRef = useRef(requestClose)
  const confirmingRef = useRef(confirmDiscard)

  useEffect(() => {
    requestCloseRef.current = requestClose
    confirmingRef.current = confirmDiscard
  }, [requestClose, confirmDiscard])
  useEffect(() => {
    if (!body) return
    const panel = sheet.current
    if (!panel) return
    const activePanel = panel
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    const app = document.querySelector<HTMLElement>('.admin-shell')
    const previousInert = app?.inert ?? false
    document.body.style.overflow = 'hidden'
    if (app) app.inert = true
    activePanel.focus()

    function keyboard(event: KeyboardEvent) {
      if (event.key === 'Escape') { event.preventDefault(); requestCloseRef.current(); return }
      if (event.key !== 'Tab' || confirmingRef.current) return
      const focusable = [...activePanel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      if (!focusable.length) { event.preventDefault(); activePanel.focus(); return }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keyboard)
    return () => {
      document.removeEventListener('keydown', keyboard)
      document.body.style.overflow = previousOverflow
      if (app) app.inert = previousInert
      if (previousFocus?.isConnected) previousFocus.focus()
    }
  }, [body])

  return <OrderSheetDirty.Provider value={setDirty}>
    {body && createPortal(<div className="admin-order-sheet-backdrop" dir={locale === 'ar' ? 'rtl' : 'ltr'} onMouseDown={event => { if (event.target === event.currentTarget) requestCloseRef.current() }}>
      <aside ref={sheet} className="admin-order-sheet" role="region" aria-labelledby={id} tabIndex={-1}>
        <div className="admin-order-sheet-heading"><h2 id={id}>{t('Order', 'الطلب')} <bdi>{number}</bdi></h2>
          <button type="button" className="admin-dialog-close" aria-label={t('Close order sheet', 'إغلاق لوحة الطلب')} onClick={requestClose}><StoreIcon name="close" /></button></div>
        <div className="stack">{children}</div>
      </aside>
    </div>, document.body)}
    {confirmDiscard && <ConfirmDialog initiallyOpen dir={locale === 'ar' ? 'rtl' : 'ltr'}
      title={t('Discard unsaved changes?', 'هل تريد تجاهل التغييرات غير المحفوظة؟')}
      description={t('Your changes will be lost.', 'ستفقد التغييرات التي أجريتها.')}
      cancelLabel={t('Keep editing', 'متابعة التعديل')} confirmLabel={t('Discard', 'تجاهل')}
      onDismiss={() => setConfirmDiscard(false)} onConfirm={close}>{() => null}</ConfirmDialog>}
  </OrderSheetDirty.Provider>
}
export function orderActionError(error: unknown, locale: AdminLocale) {
  const copy = adminCopy[locale].orderActions
  const known: Record<string, string> = { ORDER_STATUS_CHANGED: copy.changed, INVALID_TRANSITION: copy.invalidTransition,
    CONFIRM_PHYSICAL_RETURN: copy.confirmReturn, CANCELLATION_REASON_REQUIRED: copy.reasonRequired,
    FULFILLMENT_UNAVAILABLE: copy.fulfillmentUnavailable, RESTORATION_FAILED: copy.restoreFailed,
    COURIER_HANDOFF_REQUIRED: locale === 'ar' ? 'أدخل شركة الشحن والمرجع الظاهر للعميل قبل تسليم الشحنة.' : 'Add the courier and customer-visible reference before shipping.' }
  return known[error instanceof Error ? error.message : ''] ?? copy.fallback
}

export function transitionOrderRequest(number: string, from: Status, to: Status, reason?: string, returned?: boolean) {
  return request<{ status: Status }>('/orders/' + encodeURIComponent(number) + '/status', 'POST', { from, to, reason, returned })
}

export function OrderCancelDialog({ status, busy, error, onClose, onConfirm }: {
  status: Status; busy: boolean; error?: string; onClose: () => void; onConfirm: (reason: string, returned: boolean) => void;
}) {
  const copy = useAdminCopy().orderActions
  const formId = useId()
  const [reason, setReason] = useState('')
  const [returned, setReturned] = useState(false)
  return <CatalogDialog title={copy.cancelTitle} onClose={onClose} dirty={Boolean(reason || returned)} busy={busy}
    className="admin-confirm-dialog--compact" footer={dismiss => <>
      <Button variant="secondary" onClick={dismiss} disabled={busy}>{copy.keep}</Button>
      <Button type="submit" form={formId} loading={busy}>{copy.confirmCancel}</Button>
    </>}>
    <form id={formId} className="stack" onSubmit={event => {
      event.preventDefault()
      const values = new FormData(event.currentTarget)
      onConfirm(String(values.get('reason') ?? ''), values.has('returned'))
    }}>
      <p>{copy.cancelDescription}</p>
      <label>{copy.cancelReason}<textarea name="reason" required maxLength={500} value={reason} onChange={event => setReason(event.currentTarget.value)} disabled={busy} /></label>
      {(status === 'shipped' || status === 'out_for_delivery') && <label className="inline">
        <input type="checkbox" name="returned" checked={returned} onChange={event => setReturned(event.currentTarget.checked)} disabled={busy} required />{copy.returned}</label>}
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  </CatalogDialog>
}

export function OrderStatusMenu({ number, status: initial, detailsHref }: { number: string; status: Status; detailsHref: string }) {
  const locale = useAdminLocale()
  const copy = useAdminCopy().orderActions
  const t = useCatalogText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [status, setStatus] = useState(initial)
  const [cancel, setCancel] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submitting = useRef(false)
  const allowed = transitions[status]

  async function update(to: Status, reason?: string, returned?: boolean) {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setError('')
    try {
      const updated = await transitionOrderRequest(number, status, to, reason, returned)
      setStatus(updated.status)
      setCancel(false)
      notify(copy.updated)
      router.refresh()
    } catch (failure) {
      const message = orderActionError(failure, locale)
      if (to === 'cancelled') setError(message)
      else notify(message, 'error')
      if (failure instanceof Error && failure.message === 'COURIER_HANDOFF_REQUIRED') router.push(detailsHref, { scroll: false })
      else if (failure instanceof Error && failure.message === 'ORDER_STATUS_CHANGED') router.refresh()
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return <>
    {allowed.length ? <DropdownMenu dir={locale === 'ar' ? 'rtl' : 'ltr'} modal={false}>
      <DropdownMenuTrigger className="admin-status-trigger" disabled={busy} aria-busy={busy}
        aria-label={t('Change status', 'تغيير الحالة') + ' · ' + number + ' · ' + statusLabels[status][locale]}>
        <OrderStatus status={status} locale={locale} /><StoreIcon name="chevron-down" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="admin-row-actions-menu">{allowed.map(next => <DropdownMenuItem key={next} className="admin-row-action"
        onSelect={() => { if (next === 'cancelled') { setError(''); setCancel(true) } else void update(next) }}>
        <OrderStatus status={next} locale={locale} />
      </DropdownMenuItem>)}</DropdownMenuContent>
    </DropdownMenu> : <OrderStatus status={status} locale={locale} />}
    {cancel && <OrderCancelDialog status={status} busy={busy} error={error} onClose={() => setCancel(false)}
      onConfirm={(reason, returned) => void update('cancelled', reason, returned)} />}
  </>
}
