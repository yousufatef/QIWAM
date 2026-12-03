'use client'

import { useState } from 'react'
import { type Locale } from '@/lib/catalog/types'
import { QuickAdd } from './bag'

const copy = {
  en: { quantity: 'Quantity', increase: 'Increase quantity', decrease: 'Decrease quantity' },
  ar: { quantity: 'الكمية', increase: 'زيادة الكمية', decrease: 'تقليل الكمية' },
}
export function Purchase({ locale, id, max }: { locale: Locale; id: string; max: number }) {
  const [quantity, setQuantity] = useState(1)
  const t = copy[locale]
  if (max < 1) return null
  return <div className="product-purchase">
    <div className="quantity" role="group" aria-label={t.quantity}>
      <button type="button" className="secondary" disabled={quantity <= 1} aria-label={t.decrease} onClick={() => setQuantity(quantity - 1)}>−</button>
      <output>{quantity}</output>
      <button type="button" className="secondary" disabled={quantity >= max} aria-label={t.increase} onClick={() => setQuantity(quantity + 1)}>+</button>
    </div>
    <QuickAdd locale={locale} variantId={id} quantity={quantity} />
  </div>
}
