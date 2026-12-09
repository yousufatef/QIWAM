'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { type Locale } from '@/lib/catalog/types'
import { BagAddFeedback, useBagAdd } from './bag'
import { IconAction } from './icons'

const copy = {
  en: { quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity', buy: 'Buy now', adding: 'Adding…' },
  ar: { quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية', buy: 'اشترِ الآن', adding: 'جارٍ الإضافة…' },
}
export function Purchase({ locale, id, max, price, option, initialQuantity }: {
  locale: Locale; id: string; max: number; price: number; option: string; initialQuantity: number;
}) {
  const [selection, setSelection] = useState(initialQuantity)
  const [pastPurchase, setPastPurchase] = useState(false)
  const inline = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const quantity = Math.max(1, Math.min(selection, max))
  const { add, busy, feedback } = useBagAdd(locale, id, price, quantity)
  const t = copy[locale]
  useEffect(() => {
    const controls = inline.current
    if (!controls) return
    const mobile = window.matchMedia('(max-width: 48rem)')
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => setPastPurchase(mobile.matches && controls.getBoundingClientRect().bottom <= 0))
    }
    update()
    mobile.addEventListener('change', update)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      cancelAnimationFrame(frame)
      mobile.removeEventListener('change', update)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [max])

  if (max < 1) return null
  function setQuantity(next: number) {
    setSelection(next)
    const url = new URL(window.location.href)
    url.searchParams.set('qty', String(next))
    window.history.replaceState(null, '', url)
  }
  async function buy() {
    const outcome = await add()
    if (outcome?.accepted && !outcome.adjusted) router.push(pathFor(locale, '/checkout'))
  }
  const stepper = <div className="quantity" role="group" aria-label={t.quantity}>
    <IconAction icon="minus" label={t.decrease} disabled={busy || quantity <= 1} onClick={() => setQuantity(quantity - 1)} />
    <output>{quantity}</output>
    <IconAction icon="add" label={t.increase} disabled={busy || quantity >= max} onClick={() => setQuantity(quantity + 1)} />
  </div>
  const addButton = <Button type="button" aria-label={ui.addToBag[locale]} aria-busy={busy || undefined} disabled={busy}
    onClick={() => { void add() }}>
    {busy ? <Spinner label={t.adding} showLabel={false} className="q-spinner--button" /> : ui.addToBag[locale]}
  </Button>
  return <div className="purchase-controls">
    <div ref={inline} className="product-purchase">
      {stepper}{addButton}
      <Button type="button" className="secondary" disabled={busy} onClick={buy}>{t.buy}</Button>
    </div>
    {!pastPurchase && <BagAddFeedback locale={locale} feedback={feedback} />}
    {pastPurchase && <div className="mobile-buy-bar">
      <div className="mobile-buy-meta"><small>{option}</small><strong><bdi>{money(price, locale)}</bdi></strong></div>
      <div className="product-purchase">{stepper}{addButton}</div>
      <BagAddFeedback locale={locale} feedback={feedback} />
    </div>}
  </div>
}
