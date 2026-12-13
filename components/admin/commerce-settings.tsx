'use client'

import { useRouter } from 'next/navigation'
import { useState, type FormEvent } from 'react'
import type { ZoneCode } from '@/config/delivery'
import type { Promo } from '@/lib/commerce'
import { request } from './shared'
import { useAdminCopy, useAdminLocale, useAdminText } from './navigation'
import { useStoreActionToast } from '../store/action-feedback'
import type { Copy } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { AdminEditorHeader, AdminEditorSection, type AdminEditorTitle } from './editor-ui'
import { Pagination } from './pagination'
import { AdminStatusFilter, AdminStatusSwitch, AdminTableSearch, matchesAdminStatus, useAdminListStatus, type AdminFilterValues } from './table-ui'
import { CatalogActions, CatalogDetails, useCatalogText } from './catalog-actions'
import { money } from '../../lib/catalog/copy'
import { AdminFormGuard } from './form-guard'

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
  const [dirty, setDirty] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      await request<Zone>('/delivery', 'PUT', { code: zone.code, active, fee: numeric(data, 'fee'),
        daysMin: numeric(data, 'daysMin'), daysMax: numeric(data, 'daysMax') })
      setDirty(false)
      notify(copy.deliverySaved)
      router.replace(heading?.backHref ?? '/admin/delivery')
    } catch {
      setMessage(copy.deliveryInvalid)
      setBusy(false)
    }
  }
  return <form className="stack admin-editor admin-record-form admin-setting-form" onChange={() => setDirty(true)} onSubmit={submit} aria-busy={busy}>
    <AdminFormGuard dirty={dirty} />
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
  const [dirty, setDirty] = useState(false)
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
      setDirty(false)
      notify(promo ? copy.promotionSaved : tr('Promotion added successfully.'))
      router.replace(heading?.backHref ?? '/admin/promos')
    } catch (error) {
      setMessage(error instanceof Error && error.message === 'PROMO_LIMIT_BELOW_USAGE' ? copy.limitBelowUses : copy.promotionInvalid)
      setBusy(false)
    }
  }
  return <form className="stack admin-editor admin-record-form admin-setting-form" onChange={() => setDirty(true)} onSubmit={submit} aria-busy={busy}>
    <AdminFormGuard dirty={dirty} />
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
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<AdminFilterValues>({})
  const [rows, saveStatus] = useAdminListStatus(zones)
  const pageSize = 8
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const search = query.trim().toLocaleLowerCase()
  const filteredZones = rows.filter(zone => matchesAdminStatus(zone.active, status) &&
    [zone.code, names[zone.code].en, names[zone.code].ar].some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredZones.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageZones = filteredZones.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  async function changeStatus(zone: Zone, active: boolean) {
    if (active) await request('/delivery', 'PUT', { ...zone, active })
    else await request('/delivery/' + encodeURIComponent(zone.code), 'DELETE')
    saveStatus(zone.code, active)
  }
  return <div className="stack">
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
        onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <AdminStatusFilter values={status} onChange={value => { setStatus(value); setPage(1) }} />
      <span className="admin-table-count" role="status">{number.format(filteredZones.length)}</span>
    </div>
    {filteredZones.length === 0 ? <p className="panel" role="status">{records.noMatches}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={settings.deliveryTitle}>
      <table><caption>{settings.deliveryTitle}</caption><thead><tr><th scope="col">{settings.governorate}</th>
        <th scope="col">{settings.fee}</th><th scope="col">{settings.minimumDays} / {settings.maximumDays}</th>
        <th scope="col">{settings.status}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pageZones.map(zone => <tr key={zone.code}>
          <th scope="row">{names[zone.code][locale]}</th><td>{zone.fee === null ? '—' : money(zone.fee, locale)}</td>
          <td>{zone.daysMin === null ? '—' : number.format(zone.daysMin)}–{zone.daysMax === null ? '—' : number.format(zone.daysMax)}</td>
          <td><AdminStatusSwitch name={names[zone.code][locale]} active={zone.active} onChange={next => changeStatus(zone, next)} /></td>
          <td><CatalogActions kind="zone" name={names[zone.code][locale]} edit={'/admin/delivery/' + encodeURIComponent(zone.code)}
            details={<CatalogDetails fields={[
              [settings.code, <bdi key="code">{zone.code}</bdi>], [settings.status, zone.active ? settings.enabled : settings.disabled],
              [settings.fee, zone.fee === null ? '—' : money(zone.fee, locale)],
              [settings.minimumDays, zone.daysMin === null ? '—' : number.format(zone.daysMin)],
              [settings.maximumDays, zone.daysMax === null ? '—' : number.format(zone.daysMax)],
            ]} />} /></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredZones.length > 0 && <Pagination page={currentPage} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />}
  </div>
}

export function PromotionList({ promos }: { promos: Promotion[] }) {
  const copy = useAdminCopy().orders
  const settings = useAdminCopy().commerce
  const records = useAdminCopy().records
  const locale = useAdminLocale()
  const tr = useAdminText()
  const t = useCatalogText()
  const router = useRouter()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<AdminFilterValues>({})
  const [rows, saveStatus] = useAdminListStatus(promos)
  const pageSize = 8
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })
  const search = query.trim().toLocaleLowerCase()
  const filteredPromos = rows.filter(promo => matchesAdminStatus(promo.active, status) &&
    [promo.code, promo.kind, promo.kind === 'percent' ? settings.percentage : settings.fixed, promo.active ? settings.enabled : settings.disabled]
      .some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredPromos.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pagePromos = filteredPromos.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  async function changeStatus(promo: Promotion, active: boolean) {
    const { code, kind, value, minSubtotal, usageLimit, expiresAt } = promo
    await request('/promos', 'PUT', { code, kind, value, minSubtotal, usageLimit, expiresAt, active })
    saveStatus(code, active)
  }
  return <div className="stack">
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
        onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <AdminStatusFilter values={status} onChange={value => { setStatus(value); setPage(1) }} />
      <span className="admin-table-count" role="status">{number.format(filteredPromos.length)}</span>
    </div>
    {filteredPromos.length === 0 ? <p className="panel" role="status">{promos.length ? records.noMatches : settings.noPromos}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={settings.promotionsTitle}>
      <table><caption>{settings.promotionsTitle}</caption><thead><tr><th scope="col">{settings.code}</th>
        <th scope="col">{settings.discountType}</th><th scope="col">{settings.used}</th><th scope="col">{settings.status}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pagePromos.map(promo => <tr key={promo.code}>
          <th scope="row"><bdi>{promo.code}</bdi></th><td>{promo.kind === 'percent' ? settings.percentage : settings.fixed}
            {' · '}{promo.kind === 'percent' ? number.format(promo.value) + '%' : money(promo.value, locale)}</td>
          <td>{number.format(promo.usedCount)}</td>
          <td><AdminStatusSwitch name={promo.code} active={promo.active} onChange={next => changeStatus(promo, next)} /></td>
          <td><CatalogActions kind="promotion" name={promo.code} edit={'/admin/promos/' + encodeURIComponent(promo.code)}
            remove={promo.usedCount === 0 ? async () => { await request('/promos/' + encodeURIComponent(promo.code), 'DELETE') } : undefined}
            onDeleted={() => router.refresh()}
            details={<CatalogDetails fields={[
              [settings.status, promo.active ? settings.enabled : settings.disabled],
              [settings.discountType, promo.kind === 'percent' ? settings.percentage : settings.fixed],
              [settings.discountValue, promo.kind === 'percent' ? number.format(promo.value) + '%' : money(promo.value, locale)],
              [settings.minimumSubtotal, money(promo.minSubtotal, locale)], [settings.used, number.format(promo.usedCount)],
              [settings.usageLimit, promo.usageLimit === null ? t('Unlimited', 'غير محدود') : number.format(promo.usageLimit)],
              [settings.expiry, promo.expiresAt ? date.format(new Date(promo.expiresAt)) : t('No expiry', 'بلا انتهاء')],
            ]} />} /></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredPromos.length > 0 && <Pagination page={currentPage} pageCount={pageCount} previous={copy.previous} next={copy.next} label={copy.pages} onPageChange={setPage} />}
  </div>
}
