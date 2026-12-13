'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'
import { statusLabels, transitions, type Status } from '@/lib/commerce'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { request } from './shared'
import { useAdminCopy, useAdminLocale } from './navigation'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { OrderCancelDialog, orderActionError, useOrderSheetDirty } from './order-overlays'
import { AdminFormGuard } from './form-guard'

export function OrderActions({ number, status, courier, courierReference, fulfillmentNote, sheet }: {
  number: string; status: Status; courier: string | null; courierReference: string | null; fulfillmentNote: string | null; sheet?: boolean;
}) {
  const router = useRouter()
  const notify = useStoreActionToast()
  const copy = useAdminCopy().orderActions
  const locale = useAdminLocale()
  const setSheetDirty = useOrderSheetDirty()
  const [cancelling, setCancelling] = useState(false)
  const [dirty, setDirty] = useState(false)
  const submitting = useRef(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const base = '/orders/' + number
  const allowed = transitions[status]
  const dispatched = status === 'shipped' || status === 'out_for_delivery'
  async function run(action: () => Promise<unknown>, fulfillment = false) {
    if (submitting.current) return
    submitting.current = true
    setBusy(true)
    setFailed(false)
    setMessage('')
    try {
      await action()
      setCancelling(false)
      if (fulfillment || !transitions[status].length) {
        setDirty(false)
        setSheetDirty(false)
      }
      if (sheet) setMessage(copy.updated)
      notify(copy.updated)
      if (fulfillment && !sheet) router.replace('/admin/orders')
      else router.refresh()
    } catch (error) {
      setFailed(true)
      setMessage(orderActionError(error, locale))
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }
  function fulfill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    return run(() => request(base + '/fulfillment', 'PUT', Object.fromEntries(data)), true)
  }
  function cancel(reason: string, returned: boolean) {
    return run(() => request(base + '/status', 'POST', { from: status, to: 'cancelled', reason, returned }))
  }
  return <section className="panel stack order-actions">
    <AdminFormGuard dirty={dirty} />
    <h2>{copy.fulfillment}</h2>
    {allowed.length > 0 ? <form className="stack" key={JSON.stringify([courier, courierReference, fulfillmentNote])} onSubmit={fulfill} aria-busy={busy}
      onChange={event => {
        const data = new FormData(event.currentTarget)
        const changed = data.get('courier') !== (courier ?? '') || data.get('courierReference') !== (courierReference ?? '') || data.get('fulfillmentNote') !== (fulfillmentNote ?? '')
        setDirty(changed)
        setSheetDirty(changed)
      }}>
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
        disabled={dirty} onClick={() => {
          if (['shipped', 'out_for_delivery', 'delivered'].includes(item) && (!courier?.trim() || !courierReference?.trim())) {
            setFailed(true)
            setMessage(locale === 'ar' ? 'أدخل شركة الشحن والمرجع الظاهر للعميل قبل تسليم الشحنة.' : 'Add the courier and customer-visible reference before shipping.')
            return
          }
          void run(() => request(base + '/status', 'POST', { from: status, to: item }))
        }}>
        {item === 'confirmed' ? copy.confirm : item === 'shipped' ? copy.shipped : item === 'delivered' ? copy.delivered : copy.outForDelivery}
      </Button>)}
      {allowed.includes('cancelled') && <Button variant="secondary" loading={busy} disabled={dirty} type="button" onClick={() => {
        setMessage('')
        setCancelling(true)
      }}>{copy.cancel}</Button>}
    </div>}
    {dirty && <p className="admin-note">{locale === 'ar' ? 'احفظ بيانات التنفيذ قبل تغيير حالة الطلب.' : 'Save fulfillment details before changing the order status.'}</p>}
    {busy ? <Spinner label={copy.updating} /> : <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : undefined}>
      {message || (!allowed.length ? statusLabels[status][locale] : '')}</p>}
    {cancelling && <OrderCancelDialog status={status} busy={busy} error={message} onClose={() => setCancelling(false)} onConfirm={cancel} />}
  </section>
}
