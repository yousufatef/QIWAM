'use client'

import { useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { OrderSummary } from '@/components/store/order-summary'
import { StoreImage } from '@/components/store/store-image'
import { localized } from '@/lib/catalog/rules'
import { money } from '@/lib/catalog/copy'
import { statusLabels, transitions, type Status } from '@/lib/commerce'
import type { commerceOrderEvents, commerceOrderItems, commerceOrders } from '@/server/db/commerce-schema'
import { adminCopy, type AdminLocale } from './copy'
import { OrderCancelDialog, orderActionError, transitionOrderRequest, useOrderSheetDirty } from './order-overlays'
import { OrderStatus } from './order-status'
import { PrintInvoice } from './print-invoice'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { request } from './shared'

type Order = typeof commerceOrders.$inferSelect
type Item = typeof commerceOrderItems.$inferSelect
type Event = typeof commerceOrderEvents.$inferSelect
type Tab = 'overview' | 'fulfillment' | 'activity' | 'inventory'

export function OrderWorkspace({ order: initial, items, events, locale }: { order: Order; items: Item[]; events: Event[]; locale: AdminLocale }) {
  const router = useRouter()
  const notify = useStoreActionToast()
  const setSheetDirty = useOrderSheetDirty()
  const copy = adminCopy[locale]
  const detail = copy.orderDetail
  const actionCopy = copy.orderActions
  const [tab, setTab] = useState<Tab>('overview')
  const [status, setStatus] = useState<Status>(initial.status)
  const [courier, setCourier] = useState(initial.courier ?? '')
  const [reference, setReference] = useState(initial.courierReference ?? '')
  const [note, setNote] = useState(initial.fulfillmentNote ?? '')
  const [saved, setSaved] = useState({ courier: initial.courier ?? '', reference: initial.courierReference ?? '', note: initial.fulfillmentNote ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [cancel, setCancel] = useState(false)
  const submitting = useRef(false)
  const allowed = transitions[status]
  const dirty = courier !== saved.courier || reference !== saved.reference || note !== saved.note
  const date = useMemo(() => new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' }), [locale])
  const tabNames: Record<Tab, string> = { overview: locale === 'ar' ? 'نظرة عامة' : 'Overview', fulfillment: locale === 'ar' ? 'التنفيذ' : 'Fulfillment', activity: locale === 'ar' ? 'النشاط' : 'Activity', inventory: locale === 'ar' ? 'المخزون' : 'Inventory' }
  function switchTab(next: Tab) { setTab(next) }
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    const tabs: Tab[] = ['overview', 'fulfillment', 'activity', 'inventory']
    const current = tabs.indexOf(tab)
    const forward = locale === 'ar' ? 'ArrowLeft' : 'ArrowRight'
    const backward = locale === 'ar' ? 'ArrowRight' : 'ArrowLeft'
    const next = event.key === forward ? (current + 1) % tabs.length : event.key === backward ? (current + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1
    if (next >= 0) { event.preventDefault(); switchTab(tabs[next]); document.getElementById('order-tab-' + tabs[next])?.focus() }
  }
  async function updateStatus(to: Status, reason?: string, returned?: boolean) {
    if (submitting.current || dirty) return
    submitting.current = true; setBusy(true); setError(''); setMessage('')
    try {
      const updated = await transitionOrderRequest(initial.number, status, to, reason, returned)
      setStatus(updated.status); setCancel(false); setMessage(actionCopy.updated); notify(actionCopy.updated); router.refresh()
    } catch (failure) {
      const msg = orderActionError(failure, locale)
      if (to === 'cancelled') setError(msg)
      else { setError(msg); notify(msg, 'error') }
      if (failure instanceof Error && failure.message === 'ORDER_STATUS_CHANGED') router.refresh()
    } finally { submitting.current = false; setBusy(false) }
  }
  async function saveFulfillment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (submitting.current) return
    submitting.current = true; setBusy(true); setError(''); setMessage('')
    try {
      await request('/orders/' + encodeURIComponent(initial.number) + '/fulfillment', 'PUT', { courier, courierReference: reference, fulfillmentNote: note })
      setSaved({ courier, reference, note }); setSheetDirty(false); setMessage(actionCopy.updated); notify(actionCopy.updated); router.refresh()
    } catch (failure) { setError(orderActionError(failure, locale)) }
    finally { submitting.current = false; setBusy(false) }
  }
  const summary = { ...initial, lines: items.map(item => ({ id: item.variantId, qty: item.qty, sku: item.sku, title: item.title, option: item.option, unitPrice: item.unitPrice, image: item.image })) }
  const dispatched = status === 'shipped' || status === 'out_for_delivery'
  return <div className="admin-order-workspace admin-order-invoice" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <header className="admin-order-workspace-header">
      <div className="admin-order-workspace-meta"><OrderStatus status={status} locale={locale} /><span><time dateTime={initial.createdAt.toISOString()}>{date.format(initial.createdAt)}</time></span><span>{initial.payment === 'cod' ? (locale === 'ar' ? 'الدفع عند الاستلام' : 'Cash on delivery') : initial.payment}</span>
        <PrintInvoice label={locale === 'ar' ? 'طباعة الفاتورة' : 'Print invoice'} /></div>
      {!!allowed.length && <div className="admin-order-transition-actions" role="group" aria-label={actionCopy.available}>
        {allowed.filter(next => next !== 'cancelled').map(next => <Button key={next} type="button" loading={busy} disabled={dirty || busy} onClick={() => {
          if (['shipped', 'out_for_delivery', 'delivered'].includes(next) && (!courier.trim() || !reference.trim())) { setError(locale === 'ar' ? 'أدخل شركة الشحن والمرجع الظاهر للعميل قبل شحن الطلب.' : 'Add the courier and customer-visible reference before shipping.'); setTab('fulfillment'); return }
          void updateStatus(next)
        }}>{next === 'confirmed' ? actionCopy.confirm : next === 'shipped' ? actionCopy.shipped : next === 'delivered' ? actionCopy.delivered : actionCopy.outForDelivery}</Button>)}
        {allowed.includes('cancelled') && <Button variant="secondary" type="button" disabled={busy || dirty} onClick={() => { setError(''); setCancel(true) }}>{actionCopy.cancel}</Button>}
      </div>}
      {busy && <Spinner label={actionCopy.updating} />}
      {(error || message) && <p role={error ? 'alert' : 'status'} className={error ? 'error' : undefined}>{error || message}</p>}
      {dirty && <p className="admin-note">{locale === 'ar' ? 'احفظ بيانات التنفيذ قبل تغيير حالة الطلب.' : 'Save fulfillment details before changing the order status.'}</p>}
    </header>
    <div className="admin-order-tabs" role="tablist" aria-label={locale === 'ar' ? 'تفاصيل الطلب' : 'Order details'}>
      {(Object.keys(tabNames) as Tab[]).map(key => <button key={key} id={'order-tab-' + key} type="button" role="tab" aria-selected={tab === key} aria-controls="order-tabpanel" tabIndex={tab === key ? 0 : -1} onClick={() => switchTab(key)} onKeyDown={onTabKey}>{tabNames[key]}</button>)}
    </div>
    <section className="admin-order-tabpanel" id="order-tabpanel" role="tabpanel" aria-labelledby={'order-tab-' + tab} key={tab}>
      {tab === 'overview' && <div className="admin-order-overview-content">
        <section className="panel"><h3>{detail.customerDelivery}</h3><dl className="order-summary-totals">
          <div><dt>{detail.name}</dt><dd><bdi>{initial.customerName}</bdi></dd></div><div><dt>{detail.phone}</dt><dd><a href={'tel:' + initial.phone}><bdi>{initial.phone}</bdi></a></dd></div>
          {initial.email && <div><dt>{detail.email}</dt><dd><bdi>{initial.email}</bdi></dd></div>}
          <div><dt>{detail.address}</dt><dd><bdi>{initial.address}, {initial.city}, {localized(initial.zoneName, locale)}</bdi></dd></div>
          {initial.landmark && <div><dt>{detail.landmark}</dt><dd><bdi>{initial.landmark}</bdi></dd></div>}{initial.notes && <div><dt>{detail.deliveryNotes}</dt><dd><bdi>{initial.notes}</bdi></dd></div>}
          <div><dt>{detail.window}</dt><dd>{initial.daysMin}–{initial.daysMax} {detail.days}</dd></div>
        </dl></section>
        <section className="panel"><h3>{detail.snapshot}</h3><OrderSummary locale={locale} order={summary} showItemImages />{initial.promoCode && <p>{detail.promotion} <bdi>{initial.promoCode}</bdi></p>}
          <div className="admin-order-item-table" aria-label={locale === 'ar' ? 'تفاصيل أسعار المنتجات' : 'Order item prices'}>{items.map(item => <div key={item.id} className="admin-order-item-price">
            {item.image && /^(https:\/\/|\/demo\/)/.test(item.image) && <StoreImage src={item.image} alt="" width={40} height={40} unoptimized referrerPolicy="no-referrer" />}
            <span><bdi>{item.sku}</bdi><small>{locale === 'ar' ? 'الكمية' : 'Qty'}: {item.qty}</small></span><span><small>{locale === 'ar' ? 'سعر الوحدة' : 'Unit price'}</small><bdi>{money(item.unitPrice, locale)}</bdi></span>
          </div>)}</div>
        </section>
      </div>}
      {tab === 'fulfillment' && <section className="panel stack admin-order-fulfillment"><h3>{actionCopy.fulfillment}</h3>
        {allowed.length ? <form className="stack" onSubmit={saveFulfillment} aria-busy={busy}>
          <label>{actionCopy.courier}<input value={courier} onChange={event => { const value = event.currentTarget.value; setCourier(value); setSheetDirty(value !== saved.courier || reference !== saved.reference || note !== saved.note) }} maxLength={100} disabled={busy} required={dispatched} /></label>
          <label>{actionCopy.courierReference}<input value={reference} onChange={event => { const value = event.currentTarget.value; setReference(value); setSheetDirty(courier !== saved.courier || value !== saved.reference || note !== saved.note) }} maxLength={100} disabled={busy} required={dispatched} /></label>
          <label>{actionCopy.privateNotes}<textarea value={note} onChange={event => { const value = event.currentTarget.value; setNote(value); setSheetDirty(courier !== saved.courier || reference !== saved.reference || value !== saved.note) }} maxLength={500} disabled={busy} /></label>
          <div><Button type="submit" variant="secondary" loading={busy} disabled={!dirty}>{actionCopy.save}</Button></div>
        </form> : <dl className="order-summary-totals"><div><dt>{actionCopy.courier}</dt><dd>{courier || actionCopy.noCourier}</dd></div>{reference && <div><dt>{actionCopy.courierReference}</dt><dd><bdi>{reference}</bdi></dd></div>}{note && <div><dt>{actionCopy.privateNotes}</dt><dd><bdi>{note}</bdi></dd></div>}</dl>}
      </section>}
      {tab === 'activity' && <section className="panel"><h3>{detail.history}</h3><ol className="order-timeline admin-order-activity">{events.map((event, index) => <li key={event.id} className={index === events.length - 1 ? 'is-current' : undefined}>
        <div><strong>{statusLabels[event.status][locale]}</strong>{index > 0 && <small>{locale === 'ar' ? 'من' : 'From'}: {statusLabels[events[index - 1].status][locale]}</small>}{event.note && <p><bdi>{event.note}</bdi></p>}{event.actorId && <small>{locale === 'ar' ? 'معرّف المسؤول' : 'Admin actor ID'}: <bdi>{event.actorId}</bdi></small>}</div><time dateTime={event.at.toISOString()}>{date.format(event.at)}</time>
      </li>)}</ol></section>}
      {tab === 'inventory' && <section className="panel scroll admin-table admin-order-inventory" tabIndex={0} role="region" aria-label={detail.inventoryImpact}>
        <table><caption>{detail.inventoryImpact}</caption><thead><tr><th scope="col">{detail.sku}</th><th scope="col">{detail.ordered}</th><th scope="col">{detail.deducted}</th><th scope="col">{detail.restored}</th></tr></thead>
          <tbody>{items.map(item => <tr key={item.id}><th scope="row"><bdi>{item.sku}</bdi></th><td>{item.qty}</td><td>{item.deducted}</td><td>{item.restored}</td></tr>)}</tbody></table>
        {status === 'cancelled' && items.some(item => item.deducted > item.restored) && <p className="admin-note">{detail.unlimitedNotice}</p>}
      </section>}
    </section>
    <section className="admin-order-print" aria-hidden="true">
      <header className="admin-page-heading admin-order-heading"><div><h1><bdi>{initial.number}</bdi></h1>
        <p><time dateTime={initial.createdAt.toISOString()}>{date.format(initial.createdAt)}</time> · {initial.payment === 'cod' ? (locale === 'ar' ? 'الدفع عند الاستلام' : 'Cash on delivery') : initial.payment}</p></div><OrderStatus status={status} locale={locale} /></header>
      <div className="commerce-grid admin-order-overview"><section className="panel"><h2>{detail.customerDelivery}</h2><dl className="order-summary-totals">
        <div><dt>{detail.name}</dt><dd><bdi>{initial.customerName}</bdi></dd></div><div><dt>{detail.phone}</dt><dd><bdi>{initial.phone}</bdi></dd></div>
        {initial.email && <div><dt>{detail.email}</dt><dd><bdi>{initial.email}</bdi></dd></div>}
        <div><dt>{detail.address}</dt><dd><bdi>{initial.address}, {initial.city}, {localized(initial.zoneName, locale)}</bdi></dd></div>
        {initial.landmark && <div><dt>{detail.landmark}</dt><dd><bdi>{initial.landmark}</bdi></dd></div>}
      </dl></section><section className="panel"><h2>{detail.snapshot}</h2><OrderSummary locale={locale} order={summary} showItemImages />
        {initial.promoCode && <p>{detail.promotion} <bdi>{initial.promoCode}</bdi></p>}</section></div>
    </section>
    {cancel && <OrderCancelDialog status={status} busy={busy} error={error} onClose={() => setCancel(false)} onConfirm={(reason, returned) => void updateStatus('cancelled', reason, returned)} />}
  </div>
}
