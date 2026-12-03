import { money } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import type { TrackingView } from '@/lib/commerce'
import { commerceCopy } from './commerce-copy'

export function OrderSummary({ locale, order }: { locale: Locale; order: Pick<TrackingView, 'lines' | 'subtotal' | 'discount' | 'deliveryFee' | 'total'> }) {
  const t = commerceCopy[locale]
  return <>
    <ul className="order-summary-lines">{order.lines.map(line => <li key={line.id}>
      <div><strong>{localized(line.title, locale)}</strong><small>{localized(line.option, locale)} · ×{line.qty}</small></div>
      <bdi>{money(line.unitPrice * line.qty, locale)}</bdi>
    </li>)}</ul>
    <dl className="order-summary-totals">
      <div><dt>{t.subtotal}</dt><dd><bdi>{money(order.subtotal, locale)}</bdi></dd></div>
      {order.discount > 0 && <div><dt>{t.discount}</dt><dd><bdi>−{money(order.discount, locale)}</bdi></dd></div>}
      <div><dt>{t.shipping}</dt><dd>{order.deliveryFee ? <bdi>{money(order.deliveryFee, locale)}</bdi> : t.free}</dd></div>
      <div className="order-grand-total"><dt>{t.total}</dt><dd><bdi>{money(order.total, locale)}</bdi></dd></div>
    </dl>
  </>
}
