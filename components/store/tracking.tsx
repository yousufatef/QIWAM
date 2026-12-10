'use client'

import Link from 'next/link'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { pathFor } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { statusLabels, trackingStorageKey, type TrackingView } from '@/lib/commerce'
import { commerceCopy, commerceMessage, commerceRequest } from './commerce-copy'
import { OrderSummary } from './order-summary'
import { StoreNotice } from './action-feedback'
import { EmptyState } from './empty-state'
import { PageLoader } from './loading-state'

export function TrackingLookup({ locale, initialNumber = '', onFound }: {
  locale: Locale; initialNumber?: string; onFound: (order: TrackingView) => void;
}) {
  const t = commerceCopy[locale]
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setMessage('')
    try {
      const { number, token } = await commerceRequest<{ number: string; token: string }>('/orders/track', {
        number: String(data.get('number') ?? ''), phone: String(data.get('phone') ?? ''),
      })
      const order = await commerceRequest<TrackingView>('/orders/tracking', { number, token })
      try { sessionStorage.setItem(trackingStorageKey(number), token) } catch { /* Lookup works without session storage. */ }
      onFound(order)
    } catch (error) { setMessage(commerceMessage(error, locale)) }
    finally { setBusy(false) }
  }
  return <form className="panel stack tracking-lookup" onSubmit={submit} aria-busy={busy}>
    <p>{t.trackHint}</p>
    <label>{t.number}<input required name="number" defaultValue={initialNumber} maxLength={40} spellCheck={false} dir="ltr" /></label>
    <label>{t.phone}<input required name="phone" autoComplete="tel" type="tel" maxLength={40} dir="ltr" /></label>
    <Button type="submit" loading={busy}>{busy ? t.loading : t.lookup}</Button>
    {message && <StoreNotice error>{message}</StoreNotice>}
  </form>
}

export function Tracking({ locale, number, success = false }: { locale: Locale; number?: string; success?: boolean }) {
  const t = commerceCopy[locale]
  const [state, setState] = useState<{ loading?: boolean; order?: TrackingView; message?: string }>({ loading: Boolean(number) })
  useEffect(() => {
    if (!number) return
    let active = true
    async function load() {
      try {
        const token = sessionStorage.getItem(trackingStorageKey(number ?? ''))
        if (!token) { if (active) setState({}); return }
        const order = await commerceRequest<TrackingView>('/orders/tracking', { number, token })
        if (active) setState({ order })
      } catch (error) { if (active) setState({ message: commerceMessage(error, locale) }) }
    }
    void load()
    return () => { active = false }
  }, [locale, number])
  const order = state.order
  let confirmationPhone = ''
  if (success && typeof window !== 'undefined') {
    try { confirmationPhone = JSON.parse(sessionStorage.getItem('qawam:checkout-form') ?? '{}').phone ?? '' } catch { /* The order page remains useful without saved form data. */ }
  }
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })
  return <div className="stack commerce-page">
    <h1>{success && order ? t.confirmed : t.tracking}</h1>
    {state.loading ? <PageLoader label={t.loading} /> : !order ? <>
      {state.message ? <StoreNotice error>{state.message}</StoreNotice> : number && <EmptyState icon="shopping-bag"
        title={locale === 'ar' ? 'لا يوجد طلب مفتوح على هذا الجهاز' : 'No order is open on this device'}
        action={<a className="button" href="#tracking-lookup">{t.lookup}</a>} />}
      <div id="tracking-lookup" tabIndex={-1}>
        <TrackingLookup locale={locale} initialNumber={number} onFound={order => setState({ order })} />
      </div>
    </> : <>
      <div className="panel tracking-heading">
        <p>{t.number} <strong><bdi>{order.number}</bdi></strong></p>
        <span className="stock-label stock-label--on">{statusLabels[order.status][locale]}</span>
        {success && <><p>{t.finish}</p><p>{locale === 'ar' ? 'سنؤكد طلبك عبر واتساب على الرقم ' : "We'll confirm on WhatsApp at "}<bdi>{confirmationPhone || '—'}</bdi></p><p>{locale === 'ar' ? 'إجمالي الطلب: ' : 'Order total: '}<strong><bdi>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP' }).format(order.total)}</bdi></strong></p><small>{t.save}</small></>}
      </div>
      <div className="commerce-grid">
        <section className="panel stack"><h2>{t.timeline}</h2>
          <ol className="order-timeline">{order.events.map((event, index) => <li key={String(index) + event.at}>
            <strong>{statusLabels[event.status][locale]}</strong><time dateTime={event.at}>{date.format(new Date(event.at))}</time>
          </li>)}</ol>
          <dl className="order-summary-totals">
            <div><dt>{t.destination}</dt><dd>{order.city}, {localized(order.zone, locale)}</dd></div>
            <div><dt>{t.deliveryEstimate}</dt><dd><bdi>{order.daysMin}–{order.daysMax}</bdi> {t.days}</dd></div>
            {order.courier && <div><dt>{t.courier}</dt><dd>{order.courier}</dd></div>}
            {order.courierReference && <div><dt>{t.reference}</dt><dd><bdi>{order.courierReference}</bdi></dd></div>}
          </dl>
        </section>
        <section className="panel"><h2>{t.summary}</h2><OrderSummary locale={locale} order={order} /><p>{t.cod}</p></section>
      </div>
      {success ? <Link href={pathFor(locale, '/track/' + encodeURIComponent(order.number))}>{t.tracking}</Link> :
        <Button className="secondary tracking-again" type="button" onClick={() => setState({})}>{t.lookupAgain}</Button>}
    </>}
  </div>
}
