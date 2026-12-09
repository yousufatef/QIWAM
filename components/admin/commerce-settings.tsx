'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { ZoneCode } from '@/config/delivery'
import type { Promo } from '@/lib/commerce'
import { request } from './shared'
import { useAdminCopy, useAdminLocale } from './navigation'
import type { Copy } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { IconAction } from '@/components/store/icons'
import { Pagination } from './pagination'

type Zone = { code: ZoneCode; active: boolean; fee: number | null; daysMin: number | null; daysMax: number | null }
type Promotion = Omit<Promo, 'expiresAt'> & { expiresAt: string | null }

const numeric = (data: FormData, key: string) => data.get(key) ? Number(data.get(key)) : null
export function DeliveryForm({ zone }: { zone: Zone }) {
  const router = useRouter()
  const copy = useAdminCopy().commerce
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState(zone.active)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    try {
      const result = await request<Zone>('/delivery', 'PUT', { code: zone.code, active, fee: numeric(data, 'fee'),
        daysMin: numeric(data, 'daysMin'), daysMax: numeric(data, 'daysMax') })
      setActive(result.active)
      setMessage(copy.deliverySaved)
      router.refresh()
    } catch { setMessage(copy.deliveryInvalid) }
    finally { setBusy(false) }
  }
  return <form className="panel stack admin-record-form admin-setting-form" onSubmit={submit}>
    <div className="controls">
      <label>{copy.fee}<input type="number" min={0} max={2147483647} name="fee" defaultValue={zone.fee ?? ''} required={active} /></label>
      <label>{copy.minimumDays}<input type="number" min={1} max={365} name="daysMin" defaultValue={zone.daysMin ?? ''} required={active} /></label>
      <label>{copy.maximumDays}<input type="number" min={1} max={365} name="daysMax" defaultValue={zone.daysMax ?? ''} required={active} /></label>
    </div>
    <label className="inline"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />{copy.enableDelivery}</label>
    <div className="row"><Button type="submit" loading={busy}>{copy.saveZone}</Button></div>
    <p role="status">{message}</p>
  </form>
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
      const saved = await request<Promotion>('/promos', 'PUT', { code: data.get('code'), kind: data.get('kind'), value: numeric(data, 'value'),
        minSubtotal: numeric(data, 'minimum') ?? 0, usageLimit: numeric(data, 'limit'), active: data.has('active'),
        expiresAt: expiry ? new Date(expiry + ':00Z').toISOString() : null })
      setMessage(copy.promotionSaved)
      if (!promo) router.replace('/admin/promos/' + encodeURIComponent(saved.code))
      else router.refresh()
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'PROMO_LIMIT_BELOW_USAGE' ? copy.limitBelowUses : copy.promotionInvalid)
    } finally { setBusy(false) }
  }
  return <form className="panel stack admin-record-form admin-setting-form" onSubmit={submit}>
    <div className="controls">
      <label>{copy.code}<input name="code" required maxLength={32} pattern="[A-Za-z0-9\x2D]+" defaultValue={promo?.code} readOnly={Boolean(promo)} dir="ltr" /></label>
      <label>{copy.discountType}<select name="kind" defaultValue={promo?.kind}><option value="percent">{copy.percentage}</option><option value="fixed">{copy.fixed}</option></select></label>
      <label>{copy.discountValue}<input name="value" type="number" min={1} required defaultValue={promo?.value} /></label>
      <label>{copy.minimumSubtotal}<input name="minimum" type="number" min={0} defaultValue={promo?.minSubtotal} /></label>
      <label>{copy.usageLimit}<input name="limit" type="number" min={1} defaultValue={promo?.usageLimit ?? ''} /></label>
      <label>{copy.expiry}<input name="expiry" type="datetime-local" defaultValue={promo?.expiresAt?.slice(0, 16)} dir="ltr" /></label>
    </div>
    <label className="inline"><input name="active" type="checkbox" defaultChecked={promo?.active} />{copy.enablePromotion}</label>
    <div className="row"><Button type="submit" loading={busy}>{copy.savePromotion}</Button></div>
    <p role="status">{message}</p>
  </form>
}

export function DeliveryList({ zones, names }: { zones: Zone[]; names: Record<ZoneCode, Copy> }) {
  const copy = useAdminCopy().orders
  const settings = useAdminCopy().commerce
  const locale = useAdminLocale()
  const [page, setPage] = useState(1)
  const pageSize = 8
  const pageCount = Math.max(1, Math.ceil(zones.length / pageSize))
  return <div className="stack">
    <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={settings.deliveryTitle}>
      <table><caption>{settings.deliveryTitle}</caption><thead><tr><th scope="col">{settings.governorate}</th>
        <th scope="col">{settings.fee}</th><th scope="col">{settings.minimumDays} / {settings.maximumDays}</th>
        <th scope="col">{settings.status}</th><th scope="col">{settings.action}</th></tr></thead>
        <tbody>{zones.map((zone, index) => <tr key={zone.code} hidden={Math.floor(index / pageSize) + 1 !== page}>
          <th scope="row">{names[zone.code][locale]}</th><td>{zone.fee ?? '—'}</td>
          <td>{zone.daysMin ?? '—'}–{zone.daysMax ?? '—'}</td>
          <td><span className={'admin-chip ' + (zone.active ? 'admin-chip-active' : '')}>{zone.active ? settings.enabled : settings.disabled}</span></td>
          <td><IconAction icon="edit" href={'/admin/delivery/' + encodeURIComponent(zone.code)}
            label={settings.edit + ' ' + names[zone.code][locale]} text={settings.edit} tooltip={false} variant="quiet" /></td>
        </tr>)}</tbody>
      </table>
    </div>
    <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />
  </div>
}

export function PromotionList({ promos }: { promos: Promotion[] }) {
  const copy = useAdminCopy().orders
  const settings = useAdminCopy().commerce
  const locale = useAdminLocale()
  const [page, setPage] = useState(1)
  const pageSize = 8
  const pageCount = Math.max(1, Math.ceil(promos.length / pageSize))
  if (promos.length === 0) return <p className="panel" role="status">{settings.noPromos}</p>
  return <div className="stack">
    <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={settings.promotionsTitle}>
      <table><caption>{settings.promotionsTitle}</caption><thead><tr><th scope="col">{settings.code}</th>
        <th scope="col">{settings.discountType}</th><th scope="col">{settings.used}</th><th scope="col">{settings.status}</th><th scope="col">{settings.action}</th></tr></thead>
        <tbody>{promos.map((promo, index) => <tr key={promo.code} hidden={Math.floor(index / pageSize) + 1 !== page}>
          <th scope="row"><bdi>{promo.code}</bdi></th><td>{promo.kind === 'percent' ? settings.percentage : settings.fixed}
            {' · '}{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(promo.value)}</td>
          <td>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(promo.usedCount)}</td>
          <td><span className={'admin-chip ' + (promo.active ? 'admin-chip-active' : '')}>{promo.active ? settings.enabled : settings.disabled}</span></td>
          <td><IconAction icon="edit" href={'/admin/promos/' + encodeURIComponent(promo.code)}
            label={settings.edit + ' ' + promo.code} text={settings.edit} tooltip={false} variant="quiet" /></td>
        </tr>)}</tbody>
      </table>
    </div>
    <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />
  </div>
}
