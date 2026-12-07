'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { ZoneCode } from '@/config/delivery'
import type { Promo } from '@/lib/commerce'
import { request } from './shared'
import { useAdminCopy, useAdminLocale } from './navigation'
import type { Copy } from '@/lib/catalog/types'

type Zone = { code: ZoneCode; active: boolean; fee: number | null; daysMin: number | null; daysMax: number | null }
type Promotion = Omit<Promo, 'expiresAt'> & { expiresAt: string | null }

const numeric = (data: FormData, key: string) => data.get(key) ? Number(data.get(key)) : null
export function DeliveryForm({ zone, name }: { zone: Zone; name: Copy }) {
  const copy = useAdminCopy().commerce
  const locale = useAdminLocale()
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
      setMessage(copy.deliverySaved)
    } catch { setMessage(copy.deliveryInvalid) }
    finally { setBusy(false) }
  }
  return <details className="panel">
    <summary>{name[locale]} · {savedActive ? copy.enabled : copy.disabled}</summary>
    <form className="controls" onSubmit={submit}>
      <label>{copy.fee}<input type="number" min={0} max={2147483647} name="fee" defaultValue={zone.fee ?? ''} required={active} /></label>
      <label>{copy.minimumDays}<input type="number" min={1} max={365} name="daysMin" defaultValue={zone.daysMin ?? ''} required={active} /></label>
      <label>{copy.maximumDays}<input type="number" min={1} max={365} name="daysMax" defaultValue={zone.daysMax ?? ''} required={active} /></label>
      <label className="inline"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />{copy.enableDelivery}</label>
      <button disabled={busy}>{copy.saveZone}</button><p role="status">{message}</p>
    </form>
  </details>
}

export function PromotionForm({ promo }: { promo?: Promotion }) {
  const router = useRouter()
  const copy = useAdminCopy().commerce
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
      setMessage(copy.promotionSaved)
      if (!promo) form.reset()
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'PROMO_LIMIT_BELOW_USAGE' ? copy.limitBelowUses : copy.promotionInvalid)
    } finally { setBusy(false) }
  }
  return <details className="panel">
    <summary>{promo ? <><bdi>{promo.code}</bdi> · {promo.usedCount} {copy.used}</> : copy.createPromotion}</summary>
    <form className="controls" onSubmit={submit}>
      <label>{copy.code}<input name="code" required maxLength={32} pattern="[A-Za-z0-9\x2D]+" defaultValue={promo?.code} readOnly={Boolean(promo)} dir="ltr" /></label>
      <label>{copy.discountType}<select name="kind" defaultValue={promo?.kind}><option value="percent">{copy.percentage}</option><option value="fixed">{copy.fixed}</option></select></label>
      <label>{copy.discountValue}<input name="value" type="number" min={1} required defaultValue={promo?.value} /></label>
      <label>{copy.minimumSubtotal}<input name="minimum" type="number" min={0} defaultValue={promo?.minSubtotal} /></label>
      <label>{copy.usageLimit}<input name="limit" type="number" min={1} defaultValue={promo?.usageLimit ?? ''} /></label>
      <label>{copy.expiry}<input name="expiry" type="datetime-local" defaultValue={promo?.expiresAt?.slice(0, 16)} dir="ltr" /></label>
      <label className="inline"><input name="active" type="checkbox" defaultChecked={promo?.active} />{copy.enablePromotion}</label>
      <button disabled={busy}>{copy.savePromotion}</button><p role="status">{message}</p>
    </form>
  </details>
}
