'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState, type FormEvent } from 'react'
import { statusLabels, transitions, type Status } from '@/lib/commerce'
import { IconAction } from '@/components/store/icons'
import { request } from './shared'

const labels: Record<string, string> = {
  ORDER_STATUS_CHANGED: 'The order changed. Refresh before updating it again.',
  INVALID_TRANSITION: 'That status change is unavailable.',
  CONFIRM_PHYSICAL_RETURN: 'Confirm the items were returned before cancelling.',
  CANCELLATION_REASON_REQUIRED: 'Enter a cancellation reason.',
  FULFILLMENT_UNAVAILABLE: 'Fulfillment is closed for this order.',
  RESTORATION_FAILED: 'Stock could not be restored. The order was not cancelled.',
}

export function OrderActions({ number, status, courier, courierReference, fulfillmentNote }: {
  number: string; status: Status; courier: string | null; courierReference: string | null; fulfillmentNote: string | null;
}) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const base = '/orders/' + number
  const allowed = transitions[status]
  const dispatched = status === 'shipped' || status === 'out_for_delivery'
  async function run(action: () => Promise<unknown>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
      dialog.current?.close()
      router.refresh()
      setMessage('Order updated.')
    } catch (error) {
      setMessage(error instanceof Error ? labels[error.message] ?? 'The order could not be updated. Try again.' : 'The order could not be updated.')
    } finally { setBusy(false) }
  }
  function fulfill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    return run(() => request(base + '/fulfillment', 'PUT', Object.fromEntries(data)))
  }
  function cancel(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    return run(() => request(base + '/status', 'POST', { from: status, to: 'cancelled', reason: data.get('reason'), returned: data.has('returned') }))
  }
  return <section className="panel stack">
    <h2>Fulfillment</h2>
    {allowed.length > 0 ? <form className="controls" onSubmit={fulfill}>
      <label>Courier<input name="courier" maxLength={100} defaultValue={courier ?? ''} /></label>
      <label>Customer-visible courier reference<input name="courierReference" maxLength={100} defaultValue={courierReference ?? ''} /></label>
      <label>Private fulfillment notes<textarea name="fulfillmentNote" maxLength={500} defaultValue={fulfillmentNote ?? ''} /></label>
      <button className="secondary" disabled={busy}>Save fulfillment</button>
    </form> : <div>
      <p>{courier || 'No courier recorded.'}{courierReference && <> · <bdi>{courierReference}</bdi></>}</p>
      {fulfillmentNote && <p>Private fulfillment notes<br /><bdi>{fulfillmentNote}</bdi></p>}
    </div>}
    {!!allowed.length && <div className="row" aria-label="Available status changes">
      {allowed.filter(item => item !== 'cancelled').map(item => <button key={item} type="button" disabled={busy}
        onClick={() => run(() => request(base + '/status', 'POST', { from: status, to: item }))}>
        {item === 'confirmed' ? 'Confirm order' : item === 'shipped' ? 'Mark shipped' : item === 'delivered' ? 'Mark delivered' : 'Mark out for delivery'}
      </button>)}
      {allowed.includes('cancelled') && <button className="secondary" disabled={busy} type="button" onClick={() => {
        setMessage('')
        dialog.current?.showModal()
      }}>Cancel order</button>}
    </div>}
    <p role="status">{busy ? 'Updating order…' : message || (!allowed.length ? statusLabels[status].en : '')}</p>
    <dialog ref={dialog} className="confirm-dialog" aria-labelledby="cancel-title">
      <form onSubmit={cancel} className="stack">
        <div className="admin-dialog-heading"><h2 id="cancel-title">Cancel order</h2>
          <IconAction icon="close" label="Close cancellation confirmation" onClick={() => dialog.current?.close()} /></div>
        <p>Cancellation is final and returns eligible units to inventory.</p>
        <label>Internal cancellation reason<textarea name="reason" required maxLength={500} /></label>
        {dispatched && <label className="inline"><input type="checkbox" name="returned" required />All dispatched items have physically returned.</label>}
        {message && <p className="error" role="alert">{message}</p>}
        <div className="row"><button className="secondary" disabled={busy} type="button" onClick={() => dialog.current?.close()}>Keep order</button>
          <button disabled={busy}>Confirm cancellation</button></div>
      </form>
    </dialog>
  </section>
}
