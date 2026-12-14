'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/shared/button'
import { FormControl, FormField } from '@/components/shared/form-field'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import { egyptPhone, quotePriceChanged, trackingStorageKey, type DeliveryZone, type OrderReceipt, type QuoteView } from '@/lib/commerce'
import type { Locale } from '@/lib/catalog/types'
import { removePurchased, revalidateBag, useBagLines } from './bag'
import { commerceCopy, commerceMessage, commerceRequest, CommerceRequestError } from './commerce-copy'
import { OrderSummary } from './order-summary'
import { EmptyState } from './empty-state'
import { CheckoutSkeleton } from './loading-state'
import { StoreNotice } from './action-feedback'
import { DeliveryWindow, FreeShippingProgress } from './delivery-estimate'
import { StoreImage } from './store-image'
import { StoreIcon } from './icons'

const checkoutKey = 'qawam:checkout-key'
const fields = ['customerName', 'phone', 'email', 'city', 'address'] as const
type Field = typeof fields[number]
const formStorage = 'qawam:checkout-form'

export function Checkout({ locale, zones, quoteOnly = false }: { locale: Locale; zones: DeliveryZone[]; quoteOnly?: boolean }) {
  const router = useRouter()
  const bag = useBagLines()
  const t = commerceCopy[locale]
  const [ready, setReady] = useState(false)
  const [zone, setZone] = useState('')
  const [promo, setPromo] = useState('')
  const [review, setReview] = useState<{ quote: QuoteView; key: string }>()
  const [busy, setBusy] = useState<'quote' | 'place'>()
  const [message, setMessage] = useState('')
  const [validation, setValidation] = useState<Field[]>([])
  const [paymentMethod, setPaymentMethod] = useState('cod')
  const [formValues, setFormValues] = useState<Record<string, string>>({})
  const [loadError, setLoadError] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const keyRef = useRef<string>(null)
  const recovering = useRef(false)
  const finish = useRef(false)
  const placing = useRef(false)
  const lines = bag.map(({ id, qty }) => ({ id, qty }))
  const lineKey = JSON.stringify(bag.map(({ id, qty, price }) => ({ id, qty, price })))
  const quoteKey = JSON.stringify({ lines: lineKey, zone, promo: promo.trim() })
  const reviewed = review?.key === quoteKey ? review.quote : undefined

  const complete = useCallback(async (receipt: OrderReceipt) => {
    if (finish.current) return
    finish.current = true
    try { sessionStorage.setItem(trackingStorageKey(receipt.number), receipt.lookupToken) } catch { /* Tracking lookup remains available. */ }
    try { await removePurchased(receipt.lines) } catch { /* The order has already committed. */ }
    try { sessionStorage.removeItem(checkoutKey) } catch { /* No persisted checkout key. */ }
    router.replace(pathFor(locale, '/checkout/success') + '?n=' + encodeURIComponent(receipt.number))
  }, [locale, router])

  useEffect(() => {
    if (recovering.current) return
    recovering.current = true
    async function prepare() {
      try {
        const saved = sessionStorage.getItem(formStorage)
        if (saved) setFormValues(JSON.parse(saved) as Record<string, string>)
      } catch { /* Continue with an empty checkout form. */ }
      let key: string | null = null
      try { key = sessionStorage.getItem(checkoutKey) } catch { /* The checkout can start without a saved key. */ }
      if (key) {
        keyRef.current = key
        try {
          await complete(await commerceRequest<OrderReceipt>('/orders/receipt', {}, key))
          return
        } catch { /* A prior attempt may not have committed. */ }
      }
      try {
        if ((await revalidateBag()).adjusted) setMessage(t.bagChanged)
      } catch { setLoadError(true); setMessage(t.generic) }
      setReady(true)
    }
    void prepare()
  }, [complete, t.bagChanged, t.generic])

  useEffect(() => {
    if (!ready || !zone || !bag.length) return
    let active = true
    const controller = new AbortController()
    commerceRequest<QuoteView>('/quote', { lines, zone, promo: promo.trim() || undefined }, undefined, controller.signal)
      .then(quote => { if (active) { setReview({ quote, key: quoteKey }); setMessage(quotePriceChanged(quote, bag) ? t.changed : '') } })
      .catch(error => { if (active) { setReview(undefined); setMessage(commerceMessage(error, locale)) } })
    return () => { active = false; controller.abort() }
  }, [ready, zone, lineKey, promo, locale])

  useEffect(() => {
    if (!ready || !form.current) return
    for (const [name, value] of Object.entries(formValues)) {
      const field = form.current.elements.namedItem(name)
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement) field.value = value
    }
  }, [ready])

  async function refresh() {
    if (!zone) {
      setMessage(t.invalidZone)
      form.current?.querySelector<HTMLSelectElement>('[name=zone]')?.focus()
      return
    }
    setBusy('quote')
    setMessage('')
    setReview(undefined)
    try {
      const quote = await commerceRequest<QuoteView>('/quote', { lines, zone, promo: promo.trim() || undefined })
      setReview({ quote, key: quoteKey })
      if (quotePriceChanged(quote, bag)) setMessage(t.changed)
    } catch (error) { setMessage(commerceMessage(error, locale)) }
    finally { setBusy(undefined) }
  }

  async function place(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!reviewed || busy || placing.current || finish.current || quoteOnly) return
    const data = new FormData(event.currentTarget)
    const read = (key: string) => String(data.get(key) ?? '').trim()
    const phone = egyptPhone(read('phone'))
    if (!phone) {
      setValidation(['phone'])
      setMessage(t.phoneError)
      form.current?.querySelector<HTMLInputElement>('[name=phone]')?.focus()
      return
    }
    placing.current = true
    setBusy('place')
    setValidation([])
    setMessage('')
    try {
      const key = keyRef.current ?? crypto.randomUUID()
      keyRef.current = key
      try { sessionStorage.setItem(checkoutKey, key) } catch { /* Retries in this view still use the same key. */ }
      await complete(await commerceRequest<OrderReceipt>('/orders', {
        lines, zone, promo: promo.trim() || undefined, locale, fingerprint: reviewed.fingerprint,
        customer: { customerName: read('customerName'), phone, email: read('email') || undefined, city: read('city'),
          address: read('address'), landmark: read('landmark') || undefined, notes: read('notes') || undefined },
      }, key))
    } catch (error) {
      if (error instanceof CommerceRequestError && ['QUOTE_CHANGED', 'OUT_OF_STOCK', 'INVALID_PROMO', 'DELIVERY_UNAVAILABLE'].includes(error.code)) setReview(undefined)
      const details = error instanceof CommerceRequestError ? error.details : undefined
      if (Array.isArray(details)) {
        const issues = fields.filter(field => details.some(item => typeof item === 'string' && item.startsWith('customer.' + field + ':')))
        setValidation(issues)
        if (issues.length) form.current?.querySelector<HTMLElement>('[name="' + issues[0] + '"]')?.focus()
      }
      setMessage(commerceMessage(error, locale))
    } finally {
      placing.current = false
      setBusy(undefined)
    }
  }

  const errorText: Record<Field, string> = { customerName: t.nameError, phone: t.phoneError, email: t.emailError, city: t.cityError, address: t.addressError }
  const fieldError = (field: Field) => validation.includes(field) ? errorText[field] : undefined
  const selected = reviewed?.zone ?? zones.find(item => item.code === zone)
  const confirmDisabled = !reviewed || Boolean(busy) || quoteOnly
  const otherLocale = locale === 'ar' ? 'en' : 'ar'
  const homeLabel = locale === 'ar' ? 'الرئيسية' : 'Home'
  const checkoutLabel = locale === 'ar' ? 'إتمام الطلب' : 'Checkout'
  if (!ready) return <CheckoutSkeleton locale={locale} label={t.loading} />
  return <div className="stack commerce-page checkout-shell">
    <nav className="checkout-breadcrumb" aria-label={locale === 'ar' ? 'مسار التنقل' : 'Breadcrumb'}>
      <Link href={pathFor(locale)}>{homeLabel}</Link><span aria-hidden="true">/</span>
      <span aria-current="page">{checkoutLabel}</span>
    </nav>
    <header className="checkout-heading-row">
      <h1 className="checkout-title">{checkoutLabel}</h1>
      <a className="checkout-language" href={pathFor(otherLocale, '/checkout')} lang={otherLocale}>
        {otherLocale === 'ar' ? 'العربية' : 'English'}
      </a>
    </header>
    {!bag.length || !zones.length ?
      <><EmptyState variant={!bag.length ? 'illustrative' : 'informational'} icon="shopping-bag"
        title={!bag.length ? t.noBag : t.unavailable}
        action={<Link className="button" href={pathFor(locale, !bag.length ? '/products' : '/bag')}>
          {!bag.length ? ui.catalog[locale] : t.back}
        </Link>} />
        {message && <StoreNotice error>{message}</StoreNotice>}</> :
      <form className="checkout-layout" ref={form} onSubmit={place} onInput={event => {
        const data = new FormData(event.currentTarget)
        const saved = Object.fromEntries([...data.entries()].map(([key, value]) => [key, String(value)]))
        try { sessionStorage.setItem(formStorage, JSON.stringify(saved)) } catch { /* Session persistence is optional. */ }
      }} aria-busy={Boolean(busy)}>
        <div className="stack">
          <fieldset className="stack checkout-section" disabled={Boolean(busy)}><legend><span>1</span>{t.contact}</legend>
            <FormField label={t.name} required disabled={Boolean(busy)} error={fieldError('customerName')}><FormControl><input name="customerName" autoComplete="name" minLength={2} maxLength={80} /></FormControl></FormField>
            <FormField label={t.phone} required disabled={Boolean(busy)} dir="ltr" description={t.phoneHint} error={fieldError('phone')}><FormControl><input name="phone" autoComplete="tel-national" type="tel" inputMode="numeric" maxLength={40} /></FormControl></FormField>
            <FormField label={t.email} optionalLabel={t.optional} disabled={Boolean(busy)} dir="ltr" error={fieldError('email')}><FormControl><input name="email" autoComplete="email" type="email" maxLength={254} /></FormControl></FormField>
          </fieldset>
          <fieldset className="stack checkout-section" disabled={Boolean(busy)}><legend><span>2</span>{t.delivery}</legend>
            <FormField label={t.zone} required disabled={Boolean(busy)} description={selected && <small className="checkout-delivery-info"><bdi>{money(selected.fee, locale)}</bdi> · <DeliveryWindow zone={selected} locale={locale} /></small>}>
              <FormControl><select name="zone" autoComplete="address-level1" value={zone} onChange={event => { setZone(event.target.value); setReview(undefined) }}>
                <option value="">{t.chooseZone}</option>
                {zones.map(item => <option key={item.code} value={item.code}>{localized(item.name, locale)} · {money(item.fee, locale)} · {item.daysMin}–{item.daysMax} {t.days}</option>)}
              </select></FormControl>
            </FormField>
            <FormField label={t.city} required disabled={Boolean(busy)} error={fieldError('city')}><FormControl><input name="city" minLength={2} maxLength={60} autoComplete="address-level2" /></FormControl></FormField>
            <FormField label={t.address} required disabled={Boolean(busy)} error={fieldError('address')}><FormControl><input name="address" minLength={5} maxLength={200} autoComplete="street-address" /></FormControl></FormField>
            <FormField label={t.landmark} optionalLabel={t.optional} disabled={Boolean(busy)}>
              <FormControl><input name="landmark" maxLength={500} /></FormControl>
            </FormField>
            <FormField label={t.notes} optionalLabel={t.optional} disabled={Boolean(busy)}>
              <FormControl><textarea name="notes" maxLength={500} rows={3} /></FormControl>
            </FormField>
          </fieldset>
          <fieldset className="checkout-section checkout-payment" disabled={Boolean(busy)}>
            <legend><span>3</span>{locale === 'ar' ? 'الدفع' : 'Payment'}</legend>
            <label className="checkout-payment-option">
              <input type="radio" name="paymentMethod" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} />
              <span><strong>{t.cod}</strong><small>{t.codHint}</small></span>
              <StoreIcon name="truck" />
            </label>
          </fieldset>
          <Button className="checkout-submit" type="submit" disabled={confirmDisabled}>
            {busy === 'place' ? t.submitting : `${t.place} · ${reviewed ? money(reviewed.total, locale) : '—'}`}
          </Button>
        </div>
        <aside className="panel checkout-summary stack">
          <header className="checkout-summary-heading"><h2>{t.summary}</h2><Link href={pathFor(locale, '/bag')}>{locale === 'ar' ? 'تعديل السلة' : 'Edit bag'}</Link></header>
          {reviewed ? <><OrderSummary locale={locale} order={reviewed} showItemImages />
            <FreeShippingProgress quote={reviewed} locale={locale} /></> :
            <ul className="order-summary-lines">{bag.map(line => <li key={line.id}>
              {line.thumbnail && <StoreImage src={line.thumbnail} alt="" width={56} height={56} unoptimized referrerPolicy="no-referrer" />}
              <span><strong>{localized(line.title, locale)}</strong><small>{localized(line.option, locale)} · ×{line.qty}</small></span>
              <bdi>{money(line.price * line.qty, locale)}</bdi>
            </li>)}</ul>}
          <details className="checkout-promo"><summary>{t.applyPromo}</summary><div>
            <FormField label={t.applyPromo} optionalLabel={t.optional} labelClassName="visually-hidden" className="checkout-promo-field"><FormControl>
              <input id="checkout-promo" name="promo" dir="ltr" maxLength={32} value={promo} disabled={Boolean(busy)} onChange={event => setPromo(event.target.value)} />
            </FormControl></FormField>
            <Button type="button" variant="secondary" disabled={Boolean(busy)} loading={busy === 'quote'} onClick={refresh}>{locale === 'ar' ? 'تطبيق' : 'Apply'}</Button>
          </div></details>
          {quoteOnly && <p>{t.placementUnavailable}</p>}
          {message && <StoreNotice error className="commerce-feedback">{message}</StoreNotice>}
        </aside>
      </form>}
  </div>
}
