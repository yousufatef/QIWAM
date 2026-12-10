'use client'

import { useRouter } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { type Locale } from '@/lib/catalog/types'
import { BagAddFeedback, useBagAdd } from './bag'
import { IconAction, StoreIcon } from './icons'

const copy = {
  en: { quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity', buy: 'Buy now · Pay on delivery', adding: 'Adding…' },
  ar: { quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية', buy: 'اشترِ الآن · الدفع عند الاستلام', adding: 'جارٍ الإضافة…' },
}
export function Purchase({ locale, id, max, price, initialQuantity, wishlist }: {
  locale: Locale; id: string; max: number; price: number; initialQuantity: number; wishlist: ReactNode;
}) {
  const [selection, setSelection] = useState(initialQuantity)
  const router = useRouter()
  const quantity = Math.max(1, Math.min(selection, max))
  const { add, busy, feedback } = useBagAdd(locale, id, price, quantity)
  const t = copy[locale]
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
  const addButton = <Button type="button" className="purchase-add" aria-busy={busy || undefined} disabled={busy}
    onClick={() => { void add() }}>
    {busy ? <Spinner label={t.adding} showLabel={false} className="q-spinner--button" /> :
      <><StoreIcon name={feedback?.added ? 'check' : 'shopping-bag'} />{ui.addToBag[locale]} <bdi>{money(price * quantity, locale)}</bdi></>}
  </Button>
  return <div className="purchase-controls">
    <div className="product-purchase">
      {stepper}{addButton}{wishlist}
      <Button type="button" className="secondary purchase-buy" disabled={busy} onClick={buy}>{t.buy}</Button>
    </div>
    <BagAddFeedback locale={locale} feedback={feedback} />
  </div>
}
