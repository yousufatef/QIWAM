'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { ZoneCode } from '@/config/delivery'
import type { Promo } from '@/lib/commerce'
import { request } from './shared'

type Zone = { code: ZoneCode; active: boolean; fee: number | null; daysMin: number | null; daysMax: number | null }
type Promotion = Omit<Promo, 'expiresAt'> & { expiresAt: string | null }

const numeric = (data: FormData, key: string) => data.get(key) ? Number(data.get(key)) : null
export function DeliveryForm({ zone, name }: { zone: Zone; name: string }) {
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState(zone.active)
  const [savedActive, setSavedActive] = useState(zone.active)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      const result = await request<Zone>('/delivery', 'PUT', { code: zone.code, active, fee: numeric(data, 'fee'),
        daysMin: numeric(data, 'daysMin'), daysMax: numeric(data, 'daysMax') })
      setActive(result.active)
      setSavedActive(result.active)
      setMessage('Delivery settings saved.')
    } catch { setMessage('Check the fee and delivery window, then try again.') }
    finally { setBusy(false) }
  }
  return <details className="panel">
    <summary>{name} · {savedActive ? 'Enabled' : 'Disabled'}</summary>
    <form className="controls" onSubmit={submit}>
      <label>Fee (EGP)<input type="number" min={0} max={2147483647} name="fee" defaultValue={zone.fee ?? ''} required={active} /></label>
      <label>Minimum days<input type="number" min={1} max={365} name="daysMin" defaultValue={zone.daysMin ?? ''} required={active} /></label>
      <label>Maximum days<input type="number" min={1} max={365} name="daysMax" defaultValue={zone.daysMax ?? ''} required={active} /></label>
      <label className="inline"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />Enable delivery</label>
      <button disabled={busy}>Save zone</button><p role="status">{message}</p>
    </form>
  </details>
}

export function PromotionForm({ promo }: { promo?: Promotion }) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const expiry = String(data.get('expiry') ?? '')
    setBusy(true)
    try {
      await request('/promos', 'PUT', { code: data.get('code'), kind: data.get('kind'), value: numeric(data, 'value'),
        minSubtotal: numeric(data, 'minimum') ?? 0, usageLimit: numeric(data, 'limit'), active: data.has('active'),
        expiresAt: expiry ? new Date(expiry + ':00Z').toISOString() : null })
      setMessage('Promotion saved.')
      if (!promo) form.reset()
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'PROMO_LIMIT_BELOW_USAGE' ? 'The limit cannot be lower than the recorded uses.' : 'Check the promotion values and try again.')
    } finally { setBusy(false) }
  }
  return <details className="panel">
    <summary>{promo ? promo.code + ' · ' + promo.usedCount + ' used' : 'Create promotion'}</summary>
    <form className="controls" onSubmit={submit}>
      <label>Code<input name="code" required maxLength={32} pattern="[A-Za-z0-9\x2D]+" defaultValue={promo?.code} readOnly={Boolean(promo)} /></label>
      <label>Discount type<select name="kind" defaultValue={promo?.kind}><option value="percent">Percentage</option><option value="fixed">Fixed (EGP)</option></select></label>
      <label>Discount value<input name="value" type="number" min={1} required defaultValue={promo?.value} /></label>
      <label>Minimum subtotal (EGP)<input name="minimum" type="number" min={0} defaultValue={promo?.minSubtotal} /></label>
      <label>Usage limit<input name="limit" type="number" min={1} defaultValue={promo?.usageLimit ?? ''} /></label>
      <label>Expiry date and time (UTC)<input name="expiry" type="datetime-local" defaultValue={promo?.expiresAt?.slice(0, 16)} /></label>
      <label className="inline"><input name="active" type="checkbox" defaultChecked={promo?.active} />Enable promotion</label>
      <button disabled={busy}>Save promotion</button><p role="status">{message}</p>
    </form>
  </details>
}
