'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/shared/button'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { type Locale } from '@/lib/catalog/types'
import { BagAddFeedback, useBagAdd } from './bag'
import { IconAction, StoreIcon } from './icons'

const copy = {
  en: { quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity', buy: 'Buy now · Pay on delivery' },
  ar: { quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية', buy: 'اشترِ الآن · الدفع عند الاستلام' },
}
export function Purchase({ locale, id, max, price, initialQuantity, wishlist }: {
  locale: Locale; id: string; max: number; price: number; initialQuantity: number; wishlist: ReactNode;
}) {
  const [selection, setSelection] = useState(initialQuantity)
  const [showSticky, setShowSticky] = useState(false)
  const mainAddButton = useRef<HTMLButtonElement>(null)
  const router = useRouter()
  const quantity = Math.max(1, Math.min(selection, max))
  const { add, busy, feedback } = useBagAdd(locale, id, price, quantity)
  const t = locale === 'ar' ? {
    quantity: '\u0627\u0644\u0643\u0645\u064a\u0629', increase: '\u0632\u064a\u0627\u062f\u0629 \u0627\u0644\u0643\u0645\u064a\u0629',
    decrease: '\u062a\u0642\u0644\u064a\u0644 \u0627\u0644\u0643\u0645\u064a\u0629',
    buy: '\u0627\u0634\u062a\u0631\u0650 \u0627\u0644\u0622\u0646 \u00b7 \u0627\u0644\u062f\u0641\u0639 \u0639\u0646\u062f \u0627\u0644\u0627\u0633\u062a\u0644\u0627\u0645',
  } : { ...copy.en, buy: 'Buy now \u00b7 Pay on delivery' }
  const addedLabel = locale === 'ar' ? '\u062a\u0645\u062a \u0627\u0644\u0625\u0636\u0627\u0641\u0629' : 'Added'
  const totalLabel = locale === 'ar' ? '\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a' : 'Total'
  useEffect(() => {
    if (max < 1) return
    const button = mainAddButton.current
    if (!button) return
    const observer = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting), { threshold: 0.05 })
    observer.observe(button)
    return () => observer.disconnect()
  }, [max])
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
  const addButton = <Button ref={mainAddButton} type="button" className="purchase-add" loading={busy} disabled={max < 1}
    onClick={() => { void add() }}>
    {!busy && <StoreIcon name={feedback?.added ? 'check' : 'shopping-bag'} />}
    {feedback?.added ? addedLabel : <>{ui.addToBag[locale]} <bdi className="purchase-add-total">{money(price * quantity, locale)}</bdi></>}
  </Button>
  return <div className="purchase-controls">
    <div className="product-purchase" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <div className="purchase-quantity">
        <span className="purchase-quantity-label">{t.quantity}</span>
        {stepper}
      </div>
      {addButton}{wishlist}
      <Button type="button" className="secondary purchase-buy" disabled={busy || max < 1} onClick={buy}>{t.buy}</Button>
    </div>
    <BagAddFeedback locale={locale} feedback={feedback} />
    <div className={'purchase-sticky-bar' + (showSticky ? ' is-visible' : '')} hidden={!showSticky}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <span className="purchase-sticky-total"><small>{totalLabel}</small><strong><bdi>{money(price * quantity, locale)}</bdi></strong></span>
      <Button type="button" className="purchase-add" loading={busy} disabled={max < 1} onClick={() => { void add() }}>
        {!busy && <StoreIcon name={feedback?.added ? 'check' : 'shopping-bag'} />}
        {feedback?.added ? addedLabel : ui.addToBag[locale]}
      </Button>
    </div>
  </div>
}
