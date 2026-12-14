'use client'

import { createContext, useContext, useId, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { statusLabels, transitions, type Status } from '@/lib/commerce'
import { StoreIcon } from '@/components/store/icons'
import { Button } from '@/components/shared/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/shared/dashboard-overlays'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { CatalogDialog, useCatalogText } from './catalog-actions'
import { adminCopy, type AdminLocale } from './copy'
import { OrderStatus } from './order-status'
import { useAdminCopy, useAdminLocale } from './navigation'
import { request } from './shared'

const OrderSheetDirty = createContext<(dirty: boolean) => void>(() => {})
export function useOrderSheetDirty() { return useContext(OrderSheetDirty) }

export function OrderSheet({ number, closeHref, children }: { number: string; closeHref: string; children: ReactNode }) {
  const router = useRouter()
  const t = useCatalogText()
  const [dirty, setDirty] = useState(false)
  return <OrderSheetDirty.Provider value={setDirty}>
    <CatalogDialog title={t('Order', 'الطلب') + ' ' + number} onClose={() => router.replace(closeHref, { scroll: false })}
      dirty={dirty} className="admin-order-sheet">{children}</CatalogDialog>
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
