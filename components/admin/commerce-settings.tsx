'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { ZoneCode } from '@/config/delivery'
import type { Promo } from '@/lib/commerce'
import { request } from './shared'
import { useAdminCopy, useAdminLocale, useAdminText } from './navigation'
import { useStoreActionToast } from '@/components/store/action-feedback'
import type { Copy } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { AdminEditorHeader, AdminEditorSection, type AdminEditorTitle } from './editor-ui'
import { Pagination } from './pagination'
import { AdminConfirmAction, AdminRowActions, AdminRowLink, AdminTableSearch } from './table-ui'
import { translateAdminError } from './copy'

type Zone = { code: ZoneCode; active: boolean; fee: number | null; daysMin: number | null; daysMax: number | null }
type Promotion = Omit<Promo, 'expiresAt'> & { expiresAt: string | null }

const numeric = (data: FormData, key: string) => data.get(key) ? Number(data.get(key)) : null
export function DeliveryForm({ zone, heading }: { zone: Zone; heading?: AdminEditorTitle }) {
  const router = useRouter()
  const notify = useStoreActionToast()
  const copy = useAdminCopy().commerce
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [active, setActive] = useState(zone.active)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      await request<Zone>('/delivery', 'PUT', { code: zone.code, active, fee: numeric(data, 'fee'),
        daysMin: numeric(data, 'daysMin'), daysMax: numeric(data, 'daysMax') })
      notify(copy.deliverySaved)
      router.replace(heading?.backHref ?? '/admin/delivery')
    } catch {
      setMessage(copy.deliveryInvalid)
      setBusy(false)
    }
  }
  return <form className="stack admin-editor admin-record-form admin-setting-form" onSubmit={submit} aria-busy={busy}>
    {heading && <AdminEditorHeader heading={heading} submitLabel={copy.saveZone} busy={busy} />}
    <AdminEditorSection title={copy.deliveryTitle}>
    <div className="admin-field-grid">
      <label>{copy.fee}<input type="number" min={0} max={2147483647} name="fee" defaultValue={zone.fee ?? ''} required={active} /></label>
      <label>{copy.minimumDays}<input type="number" min={1} max={365} name="daysMin" defaultValue={zone.daysMin ?? ''} required={active} /></label>
      <label>{copy.maximumDays}<input type="number" min={1} max={365} name="daysMax" defaultValue={zone.daysMax ?? ''} required={active} /></label>
    </div>
    <label className="inline"><input type="checkbox" checked={active} onChange={event => setActive(event.target.checked)} />{copy.enableDelivery}</label>
    </AdminEditorSection>
    {!heading && <Button type="submit" loading={busy}>{copy.saveZone}</Button>}
    {message && <p role="alert" className="error">{message}</p>}
  </form>
}

export function PromotionForm({ promo, heading }: { promo?: Promotion; heading?: AdminEditorTitle }) {
  const router = useRouter()
  const copy = useAdminCopy().commerce
  const tr = useAdminText()
  const notify = useStoreActionToast()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = event.currentTarget
    const data = new FormData(form)
    const expiry = String(data.get('expiry') ?? '')
    setBusy(true)
    setMessage('')
    try {
      await request<Promotion>('/promos', 'PUT', { code: data.get('code'), kind: data.get('kind'), value: numeric(data, 'value'),
        minSubtotal: numeric(data, 'minimum') ?? 0, usageLimit: numeric(data, 'limit'), active: data.has('active'),
        expiresAt: expiry ? new Date(expiry + ':00Z').toISOString() : null })
      notify(promo ? copy.promotionSaved : tr('Promotion added successfully.'))
      router.replace(heading?.backHref ?? '/admin/promos')
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'PROMO_LIMIT_BELOW_USAGE' ? copy.limitBelowUses : copy.promotionInvalid)
      setBusy(false)
    }
  }
  return <form className="stack admin-editor admin-record-form admin-setting-form" onSubmit={submit} aria-busy={busy}>
    {heading && <AdminEditorHeader heading={heading} submitLabel={copy.savePromotion} busy={busy} />}
    <AdminEditorSection title={copy.promotionsTitle}>
    <div className="admin-field-grid">
      <label>{copy.code}<input name="code" required maxLength={32} pattern="[A-Za-z0-9\x2D]+" defaultValue={promo?.code} readOnly={Boolean(promo)} dir="ltr" /></label>
      <label>{copy.discountType}<select name="kind" defaultValue={promo?.kind}><option value="percent">{copy.percentage}</option><option value="fixed">{copy.fixed}</option></select></label>
      <label>{copy.discountValue}<input name="value" type="number" min={1} required defaultValue={promo?.value} /></label>
      <label>{copy.minimumSubtotal}<input name="minimum" type="number" min={0} defaultValue={promo?.minSubtotal} /></label>
      <label>{copy.usageLimit}<input name="limit" type="number" min={1} defaultValue={promo?.usageLimit ?? ''} /></label>
      <label>{copy.expiry}<input name="expiry" type="datetime-local" defaultValue={promo?.expiresAt?.slice(0, 16)} dir="ltr" /></label>
    </div>
    <label className="inline"><input name="active" type="checkbox" defaultChecked={promo?.active} />{copy.enablePromotion}</label>
    </AdminEditorSection>
    {!heading && <Button type="submit" loading={busy}>{copy.savePromotion}</Button>}
    {message && <p role="alert" className="error">{message}</p>}
  </form>
}

export function DeliveryList({ zones, names }: { zones: Zone[]; names: Record<ZoneCode, Copy> }) {
  const copy = useAdminCopy().orders
  const settings = useAdminCopy().commerce
  const records = useAdminCopy().records
  const locale = useAdminLocale()
  const tr = useAdminText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const pageSize = 8
  const search = query.trim().toLocaleLowerCase()
  const filteredZones = zones.filter(zone =>
    [zone.code, names[zone.code].en, names[zone.code].ar].some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredZones.length / pageSize))
  const pageZones = filteredZones.slice((page - 1) * pageSize, page * pageSize)
  async function deactivate(zone: Zone) {
    setNotice('')
    try {
      await request('/delivery/' + encodeURIComponent(zone.code), 'DELETE')
      notify(settings.deliverySaved)
      router.refresh()
    } catch (error) {
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : tr('The request failed.'))
    }
  }
  return <div className="stack">
    {notice && <p role="status">{notice}</p>}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
        onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <span className="admin-table-count">{new Intl.NumberFormat(locale).format(filteredZones.length)}</span>
    </div>
    {filteredZones.length === 0 ? <p className="panel" role="status">{records.noMatches}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={settings.deliveryTitle}>
      <table><caption>{settings.deliveryTitle}</caption><thead><tr><th scope="col">{settings.governorate}</th>
        <th scope="col">{settings.fee}</th><th scope="col">{settings.minimumDays} / {settings.maximumDays}</th>
        <th scope="col">{settings.status}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pageZones.map(zone => <tr key={zone.code}>
          <th scope="row">{names[zone.code][locale]}</th><td>{zone.fee ?? '—'}</td>
          <td>{zone.daysMin ?? '—'}–{zone.daysMax ?? '—'}</td>
          <td><span className={'admin-chip ' + (zone.active ? 'admin-chip-active' : '')}>{zone.active ? settings.enabled : settings.disabled}</span></td>
          <td><AdminRowActions label={tr('More actions')}>
            <AdminRowLink icon="edit" href={'/admin/delivery/' + encodeURIComponent(zone.code)}
              label={settings.edit + ' ' + names[zone.code][locale]} text={settings.edit} />
            {zone.active && <AdminConfirmAction label={tr('Deactivate')} title={tr('Deactivate delivery zone?')}
              description={tr('Existing orders keep their saved delivery details.')}
              confirmLabel={tr('Deactivate')} cancelLabel={tr('Cancel')} dir={locale === 'ar' ? 'rtl' : 'ltr'}
              icon="minus" onConfirm={() => deactivate(zone)} />}
          </AdminRowActions></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredZones.length > 0 && <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />}
  </div>
}

export function PromotionList({ promos }: { promos: Promotion[] }) {
  const copy = useAdminCopy().orders
  const settings = useAdminCopy().commerce
  const records = useAdminCopy().records
  const locale = useAdminLocale()
  const tr = useAdminText()
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const pageSize = 8
  const search = query.trim().toLocaleLowerCase()
  const filteredPromos = promos.filter(promo =>
    [promo.code, promo.kind, promo.active ? settings.enabled : settings.disabled]
      .some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredPromos.length / pageSize))
  const pagePromos = filteredPromos.slice((page - 1) * pageSize, page * pageSize)
  async function remove(promo: Promotion) {
    setNotice('')
    try {
      await request('/promos/' + encodeURIComponent(promo.code), 'DELETE')
      router.refresh()
    } catch (error) {
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : tr('The request failed.'))
    }
  }
  if (promos.length === 0) return <p className="panel" role="status">{settings.noPromos}</p>
  return <div className="stack">
    {notice && <p role="status">{notice}</p>}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
        onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <span className="admin-table-count">{new Intl.NumberFormat(locale).format(filteredPromos.length)}</span>
    </div>
    {filteredPromos.length === 0 ? <p className="panel" role="status">{records.noMatches}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={settings.promotionsTitle}>
      <table><caption>{settings.promotionsTitle}</caption><thead><tr><th scope="col">{settings.code}</th>
        <th scope="col">{settings.discountType}</th><th scope="col">{settings.used}</th><th scope="col">{settings.status}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pagePromos.map(promo => <tr key={promo.code}>
          <th scope="row"><bdi>{promo.code}</bdi></th><td>{promo.kind === 'percent' ? settings.percentage : settings.fixed}
            {' · '}{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(promo.value)}</td>
          <td>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(promo.usedCount)}</td>
          <td><span className={'admin-chip ' + (promo.active ? 'admin-chip-active' : '')}>{promo.active ? settings.enabled : settings.disabled}</span></td>
          <td><AdminRowActions label={tr('More actions')}>
            <AdminRowLink icon="edit" href={'/admin/promos/' + encodeURIComponent(promo.code)}
              label={settings.edit + ' ' + promo.code} text={settings.edit} />
            {promo.usedCount === 0 && <AdminConfirmAction label={tr('Delete')} title={tr('Delete promotion?')}
              description={tr('Promotions with uses or order history cannot be deleted.')}
              confirmLabel={tr('Delete')} cancelLabel={tr('Cancel')} dir={locale === 'ar' ? 'rtl' : 'ltr'}
              onConfirm={() => remove(promo)} />}
          </AdminRowActions></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredPromos.length > 0 && <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />}
  </div>
}
