'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'
import { statusLabels, transitions, type Status } from '@/lib/commerce'
import { IconAction } from '@/components/store/icons'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { request } from './shared'
import { useAdminCopy, useAdminLocale } from './navigation'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'

export function OrderActions({ number, status, courier, courierReference, fulfillmentNote }: {
  number: string; status: Status; courier: string | null; courierReference: string | null; fulfillmentNote: string | null;
}) {
  const router = useRouter()
  const notify = useStoreActionToast()
  const copy = useAdminCopy().orderActions
  const locale = useAdminLocale()
  const dialog = useRef<HTMLDialogElement>(null)
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const base = '/orders/' + number
  const allowed = transitions[status]
  const dispatched = status === 'shipped' || status === 'out_for_delivery'
  async function run(action: () => Promise<unknown>, returnToOrders = false) {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setFailed(false)
    setMessage('')
    let leaving = false
    try {
      await action()
      dialog.current?.close()
      notify(copy.updated)
      if (returnToOrders) {
        leaving = true
        router.replace('/admin/orders')
      } else router.refresh()
    } catch (error) {
      setFailed(true)
      const code = error instanceof Error ? error.message : ''
      const known: Record<string, string> = { ORDER_STATUS_CHANGED: copy.changed, INVALID_TRANSITION: copy.invalidTransition,
        CONFIRM_PHYSICAL_RETURN: copy.confirmReturn, CANCELLATION_REASON_REQUIRED: copy.reasonRequired,
        FULFILLMENT_UNAVAILABLE: copy.fulfillmentUnavailable, RESTORATION_FAILED: copy.restoreFailed,
        COURIER_HANDOFF_REQUIRED: locale === 'ar' ? 'أدخل شركة الشحن والمرجع الظاهر للعميل قبل تسليم الشحنة.' : 'Add the courier and customer-visible reference before shipping.' }
      setMessage(known[code] ?? copy.fallback)
    } finally {
      if (!leaving) {
        submitting.current = false
        setBusy(false)
      }
    }
  }
  function fulfill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    return run(() => request(base + '/fulfillment', 'PUT', Object.fromEntries(data)), true)
  }
  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    return run(() => request(base + '/status', 'POST', { from: status, to: 'cancelled', reason: data.get('reason'), returned: data.has('returned') }))
  }
  return <section className="panel stack order-actions">
    <h2>{copy.fulfillment}</h2>
    {allowed.length > 0 ? <form className="stack" key={JSON.stringify([courier, courierReference, fulfillmentNote])} onSubmit={fulfill} aria-busy={busy}>
      <div className="controls">
        <label>{copy.courier}<input name="courier" maxLength={100} defaultValue={courier ?? ''} disabled={busy} required={dispatched} /></label>
        <label>{copy.courierReference}<input name="courierReference" maxLength={100} defaultValue={courierReference ?? ''} disabled={busy} required={dispatched} /></label>
      </div>
      <label>{copy.privateNotes}<textarea name="fulfillmentNote" maxLength={500} defaultValue={fulfillmentNote ?? ''} disabled={busy} /></label>
      <div className="row"><Button type="submit" variant="secondary" loading={busy}>{copy.save}</Button></div>
    </form> : <div>
      <p>{courier || copy.noCourier}{courierReference && <> · <bdi>{courierReference}</bdi></>}</p>
      {fulfillmentNote && <p>{copy.privateNotes}<br /><bdi>{fulfillmentNote}</bdi></p>}
    </div>}
    {!!allowed.length && <div className="row admin-order-transition-actions" role="group" aria-label={copy.available}>
      {allowed.filter(item => item !== 'cancelled').map(item => <Button key={item} type="button" loading={busy}
        onClick={() => {
          if (['shipped', 'out_for_delivery', 'delivered'].includes(item) && (!courier?.trim() || !courierReference?.trim())) {
            setFailed(true)
            setMessage(locale === 'ar' ? 'أدخل شركة الشحن والمرجع الظاهر للعميل قبل تسليم الشحنة.' : 'Add the courier and customer-visible reference before shipping.')
            return
          }
          void run(() => request(base + '/status', 'POST', { from: status, to: item }))
        }}>
        {item === 'confirmed' ? copy.confirm : item === 'shipped' ? copy.shipped : item === 'delivered' ? copy.delivered : copy.outForDelivery}
      </Button>)}
      {allowed.includes('cancelled') && <Button variant="secondary" loading={busy} type="button" onClick={() => {
        setMessage('')
        dialog.current?.showModal()
      }}>{copy.cancel}</Button>}
    </div>}
    {busy ? <Spinner label={copy.updating} /> : <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : undefined}>
      {message || (!allowed.length ? statusLabels[status][locale] : '')}</p>}
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="cancel-title">
      <form onSubmit={cancel} className="stack">
        <div className="admin-dialog-heading"><h2 id="cancel-title">{copy.cancelTitle}</h2>
          <IconAction icon="close" label={copy.closeCancel} onClick={() => dialog.current?.close()} /></div>
        <p>{copy.cancelDescription}</p>
        <label>{copy.cancelReason}<textarea name="reason" required maxLength={500} /></label>
        {dispatched && <label className="inline"><input type="checkbox" name="returned" required />{copy.returned}</label>}
        {message && <p className="error" role="alert">{message}</p>}
        <div className="row"><Button variant="secondary" disabled={busy} type="button" onClick={() => dialog.current?.close()}>{copy.keep}</Button>
          <Button type="submit" loading={busy}>{copy.confirmCancel}</Button></div>
      </form>
    </dialog>
  </section>
}
