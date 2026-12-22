'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { pathFor } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { privateTokenPattern, transitions, statusLabels, trackingStorageKey, type TrackingView } from '@/lib/commerce'
import { PrivateTrackingLink } from './private-tracking-link'
import { CommerceRequestError, commerceCopy, commerceMessage, commerceRequest } from './commerce-copy'
import { OrderSummary } from './order-summary'
import { StoreNotice } from './action-feedback'
import { EmptyState } from './empty-state'
import { PageLoader } from './loading-state'

export function TrackingLookup({ locale, initialNumber = '', onFound }: {
  locale: Locale; initialNumber?: string; onFound: (order: TrackingView, token: string) => void;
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
      onFound(order, token)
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

function subscribeFragment(update: () => void) {
  window.addEventListener('hashchange', update)
  window.addEventListener('popstate', update)
  return () => {
    window.removeEventListener('hashchange', update)
    window.removeEventListener('popstate', update)
  }
}

export function Tracking(props: { locale: Locale; number?: string; success?: boolean }) {
  const fragment = useSyncExternalStore(subscribeFragment, () => window.location.hash.slice(1), () => '')
  // Retain the fragment for reload and history navigation without storing a second copy.
  if (!props.success && !props.number && fragment && fragment !== 'main-content' && fragment !== 'tracking-lookup') {
    return <PrivateOrder key={fragment} locale={props.locale} privateToken={fragment} />
  }
  return <ReceiptTracking key={props.number} {...props} />
}

function PrivateOrder({ locale, privateToken }: { locale: Locale; privateToken: string }) {
  const t = commerceCopy[locale]
  const [order, setOrder] = useState<TrackingView>()
  const [message, setMessage] = useState('')
  const [unavailable, setUnavailable] = useState(privateTokenPattern.test(privateToken) ? '' : t.invalidLink)
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const terminal = useRef(false)

  useEffect(() => {
    if (unavailable) return
    let timer: number | undefined
    let request: AbortController | undefined
    let stopped = false
    async function load() {
      if (stopped || request || document.hidden) return
      window.clearTimeout(timer)
      request = new AbortController()
      setBusy(true)
      try {
        const next = await commerceRequest<TrackingView>('/orders/tracking', { privateToken }, undefined, request.signal)
        if (stopped) return
        terminal.current = !transitions[next.status].length
        setOrder(next)
        setMessage('')
      } catch (error) {
        if (stopped) return
        if (error instanceof CommerceRequestError && ['TRACKING_NOT_FOUND', 'TRACKING_LINK_EXPIRED'].includes(error.code)) {
          stopped = true
          setOrder(undefined)
          setUnavailable(error.code === 'TRACKING_LINK_EXPIRED' ? t.expiredLink : t.invalidLink)
        } else setMessage(commerceMessage(error, locale))
      } finally {
        request = undefined
        if (!stopped) {
          setBusy(false)
          if (!terminal.current && !document.hidden) timer = window.setTimeout(load, 45000)
        }
      }
    }
    function visible() {
      if (document.hidden) window.clearTimeout(timer)
      else if (!terminal.current) void load()
    }
    void load()
    document.addEventListener('visibilitychange', visible)
    window.addEventListener('pageshow', visible)
    return () => {
      stopped = true
      request?.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', visible)
      window.removeEventListener('pageshow', visible)
    }
  }, [locale, privateToken, revision, t, unavailable])

  return <div className="stack commerce-page">
    <h1>{t.tracking}</h1>
    {unavailable ? <EmptyState icon="shopping-bag" title={unavailable}
      action={<a className="button" href={pathFor(locale, '/track')}>{t.lookup}</a>} /> : <>
      {order ? <OrderDisplay locale={locale} order={order} portable /> : !message && <PageLoader label={t.loading} />}
      {message && <StoreNotice error>{message}</StoreNotice>}
      <Button className="tracking-again" loading={busy} onClick={() => setRevision(value => value + 1)}>{t.refreshStatus}</Button>
    </>}
  </div>
}

function OrderDisplay({ locale, order, success, lookupToken, portable }: {
  locale: Locale; order: TrackingView; success?: boolean; lookupToken?: string; portable?: boolean
}) {
  const t = commerceCopy[locale]
  const date = new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Cairo' })
  const terminal = !transitions[order.status].length
  const last = order.events[order.events.length - 1]
  return <>
      <div className="panel tracking-heading">
        <p>{t.number} <strong><bdi>{order.number}</bdi></strong></p>
        <span aria-live="polite" className={order.status === 'cancelled' ? 'stock-label' : 'stock-label stock-label--on'}>{statusLabels[order.status][locale]}</span>
        <p>{t.orderDate} <time dateTime={order.createdAt}>{date.format(new Date(order.createdAt))}</time></p>
        {terminal && last && <strong>{order.status === 'delivered' ? t.deliveredOn : t.cancelledOn} <time dateTime={last.at}>{date.format(new Date(last.at))}</time></strong>}
        {success && <><p>{order.status === 'pending' ? t.finish : t.thanks}</p><p>{t.total} <strong><bdi>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'currency', currency: 'EGP' }).format(order.total)}</bdi></strong></p><small>{t.save}</small></>}
      </div>
      {success && lookupToken && <PrivateTrackingLink key={order.number} locale={locale} number={order.number} lookupToken={lookupToken} />}
      <div className="commerce-grid">
        <section className="panel stack"><h2>{t.timeline}</h2>
          <ol className="order-timeline">{order.events.map((event, index) => <li key={String(index) + event.at} aria-current={event === last ? 'step' : undefined}>
            <strong>{statusLabels[event.status][locale]}</strong><time dateTime={event.at}>{date.format(new Date(event.at))}</time>
          </li>)}</ol>
          {(!portable || !terminal) && <dl className="order-summary-totals">
            {order.zone && <div><dt>{t.destination}</dt><dd>{order.city}, {localized(order.zone, locale)}</dd></div>}
            {!terminal && <div><dt>{t.deliveryEstimate}</dt><dd><bdi>{order.daysMin}–{order.daysMax}</bdi> {t.days}</dd></div>}
            {order.courier && <div><dt>{t.courier}</dt><dd>{order.courier}</dd></div>}
            {order.courierReference && <div><dt>{t.reference}</dt><dd><bdi>{order.courierReference}</bdi></dd></div>}
          </dl>}
        </section>
        <section className="panel"><h2>{t.summary}</h2><OrderSummary locale={locale} order={order} showItemImages={portable} /><p>{t.cod}</p></section>
      </div>
  </>
}

function ReceiptTracking({ locale, number, success = false }: { locale: Locale; number?: string; success?: boolean }) {
  const t = commerceCopy[locale]
  const [state, setState] = useState<{ loading?: boolean; order?: TrackingView; lookupToken?: string; message?: string }>({ loading: Boolean(number) })
  useEffect(() => {
    if (!number) return
    let active = true
    async function load() {
      try {
        const token = sessionStorage.getItem(trackingStorageKey(number ?? ''))
        if (!token) { if (active) setState({}); return }
        const order = await commerceRequest<TrackingView>('/orders/tracking', { number, token })
        if (active) setState({ order, lookupToken: token })
      } catch (error) { if (active) setState({ message: commerceMessage(error, locale) }) }
    }
    void load()
    return () => { active = false }
  }, [locale, number])
  const order = state.order
  return <div className="stack commerce-page">
    <h1>{success && order ? t.confirmed : t.tracking}</h1>
    {state.loading ? <PageLoader label={t.loading} /> : !order ? <>
      {state.message ? <StoreNotice error>{state.message}</StoreNotice> : number && <EmptyState icon="shopping-bag"
        title={t.noOrder}
        action={<a className="button" href="#tracking-lookup">{t.lookup}</a>} />}
      <div id="tracking-lookup" tabIndex={-1}>
        <TrackingLookup locale={locale} initialNumber={number} onFound={(order, lookupToken) => setState({ order, lookupToken })} />
      </div>
    </> : <>
      <OrderDisplay locale={locale} order={order} success={success} lookupToken={state.lookupToken} />
      {success ? <Link href={pathFor(locale, '/track/' + encodeURIComponent(order.number))}>{t.tracking}</Link> :
        <Button className="secondary tracking-again" type="button" onClick={() => setState({})}>{t.lookupAgain}</Button>}
    </>}
  </div>
}
