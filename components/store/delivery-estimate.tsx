'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { money } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import { quotePriceChanged, type DeliveryZone, type QuoteView } from '@/lib/commerce'
import type { Locale } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { commerceCopy, commerceMessage, commerceRequest } from './commerce-copy'

const zoneStorage = 'qawam:delivery-zone'
const zoneEvent = zoneStorage + ':change'
const copy = {
  en: { choose: 'Choose your governorate for delivery costs.', title: 'Delivery estimate', total: 'Estimated total',
    retry: 'Try again', progress: 'Progress toward free delivery', qualifies: 'This quote qualifies for free delivery.',
    review: 'Review the final total and any discounts at checkout.' },
  ar: { choose: 'اختر محافظتك لمعرفة تكلفة التوصيل.', title: 'تقدير التوصيل', total: 'الإجمالي التقديري',
    retry: 'حاول مرة أخرى', progress: 'التقدّم نحو التوصيل المجاني', qualifies: 'هذا العرض مؤهل للتوصيل المجاني.',
    review: 'راجع الإجمالي النهائي وأي خصومات عند إتمام الطلب.' },
}

function readZone() {
  try { return localStorage.getItem(zoneStorage) ?? '' } catch { return '' }
}
function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener(zoneEvent, listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener(zoneEvent, listener)
  }
}

export function useDeliveryZone(zones: DeliveryZone[]) {
  const stored = useSyncExternalStore(subscribe, readZone, () => '')
  const [session, setSession] = useState<string>()
  const selected = session ?? stored
  const zone = zones.find(item => item.code === selected)
  function choose(code: string) {
    try {
      localStorage.setItem(zoneStorage, code)
      setSession(undefined)
      window.dispatchEvent(new Event(zoneEvent))
    } catch { setSession(code) }
  }
  return { zone, choose }
}

export function DeliveryWindow({ zone, locale }: { zone: DeliveryZone; locale: Locale }) {
  const t = commerceCopy[locale]
  return <span>{t.deliveryEstimate} <bdi>{zone.daysMin === zone.daysMax ? zone.daysMin : zone.daysMin + '–' + zone.daysMax}</bdi> {t.days}</span>
}

export function FreeShippingProgress({ quote, locale }: { quote: QuoteView; locale: Locale }) {
  const t = copy[locale]
  const remaining = quote.freeShippingRemaining
  const net = quote.subtotal - quote.discount
  return <div className="delivery-progress">
    <progress aria-label={t.progress} value={remaining ? net : 1} max={remaining ? net + remaining : 1} />
    <small>{remaining ? <>{commerceCopy[locale].remaining} <bdi>{money(remaining, locale)}</bdi></> : t.qualifies}</small>
  </div>
}

type BagLine = { id: string; qty: number; price: number }

export function DeliveryEstimate({ lines, locale }: { lines: BagLine[]; locale: Locale }) {
  const [zoneAttempt, setZoneAttempt] = useState(0)
  const [quoteAttempt, setQuoteAttempt] = useState(0)
  const [delivery, setDelivery] = useState<{ attempt: number; zones?: DeliveryZone[] }>()
  const [response, setResponse] = useState<{ key: string; attempt: number; quote?: QuoteView; error?: string }>()
  const t = copy[locale]
  const commerce = commerceCopy[locale]
  const zones = delivery?.attempt === zoneAttempt ? delivery.zones : undefined
  const { zone, choose } = useDeliveryZone(zones ?? [])
  const request = zone ? JSON.stringify({ zone: zone.code, lines: lines.map(({ id, qty }) => ({ id, qty })) }) : ''
  const current = response?.key === request && response.attempt === quoteAttempt ? response : undefined
  const quote = current?.quote

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/delivery-zones', { signal: controller.signal }).then(async result => {
      if (!result.ok) throw Error('Delivery unavailable')
      const available: DeliveryZone[] = await result.json()
      if (!controller.signal.aborted) setDelivery({ attempt: zoneAttempt, zones: available })
    }).catch(() => { if (!controller.signal.aborted) setDelivery({ attempt: zoneAttempt }) })
    return () => controller.abort()
  }, [zoneAttempt])

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    commerceRequest<QuoteView>('/quote', JSON.parse(request), undefined, controller.signal)
      .then(quote => { if (!controller.signal.aborted) setResponse({ key: request, attempt: quoteAttempt, quote }) })
      .catch(error => {
        if (!controller.signal.aborted) setResponse({ key: request, attempt: quoteAttempt, error: commerceMessage(error, locale) })
      })
    return () => controller.abort()
  }, [request, quoteAttempt, locale])

  return <section className="bag-delivery" aria-label={t.title}>
    <h3>{t.title}</h3>
    {delivery?.attempt !== zoneAttempt ? <small role="status">{commerce.loading}</small> : !zones ?
      <div className="delivery-retry"><small role="status">{commerce.generic}</small>
        <Button type="button" className="secondary" onClick={() => setZoneAttempt(zoneAttempt + 1)}>{t.retry}</Button></div> :
      !zones.length ? <small role="status">{commerce.unavailable}</small> : <>
        <label>{commerce.zone}<select value={zone?.code ?? ''} onChange={event => {
          choose(event.target.value)
          setQuoteAttempt(quoteAttempt + 1)
        }}>
          <option value="">{commerce.chooseZone}</option>
          {zones.map(item => <option key={item.code} value={item.code}>{localized(item.name, locale)}</option>)}
        </select></label>
        {!zone ? <small>{t.choose}</small> : !current ? <small role="status">{commerce.reviewing}</small> : current.error ?
          <div className="delivery-retry"><small role="status" className="error">{current.error}</small>
            <Button type="button" className="secondary" onClick={() => setQuoteAttempt(quoteAttempt + 1)}>{t.retry}</Button></div> : quote &&
          <div className="delivery-quote" role="status">
            {quotePriceChanged(quote, lines) && <small>{commerce.changed}</small>}
            <dl className="order-summary-totals">
              <div><dt>{commerce.shipping}</dt><dd>{quote.deliveryFee ? <bdi>{money(quote.deliveryFee, locale)}</bdi> : commerce.free}</dd></div>
              <div><dt>{t.total}</dt><dd><bdi>{money(quote.total, locale)}</bdi></dd></div>
            </dl>
            <small><DeliveryWindow zone={quote.zone} locale={locale} /></small>
            <FreeShippingProgress quote={quote} locale={locale} />
            <small>{t.review}</small>
          </div>}
      </>}
  </section>
}
