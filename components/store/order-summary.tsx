import { money } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import type { TrackingView } from '@/lib/commerce'
import { commerceCopy } from './commerce-copy'
import { StoreImage } from './store-image'

export function OrderSummary({ locale, order, showItemImages = false, showImagePlaceholder = true }: {
  locale: Locale; order: Pick<TrackingView, 'lines' | 'subtotal' | 'discount' | 'deliveryFee' | 'total'>; showItemImages?: boolean; showImagePlaceholder?: boolean;
}) {
  const t = commerceCopy[locale]
  return <>
    <ul className="order-summary-lines">{order.lines.map(line => <li key={line.id}>
      <div className={showItemImages ? 'admin-order-item' : undefined}>
        {showItemImages && line.image && /^(https:\/\/|\/demo\/)/.test(line.image) && <span className="admin-order-thumbnail">
          <StoreImage src={line.image} alt="" width={56} height={56} unoptimized referrerPolicy="no-referrer" showPlaceholder={showImagePlaceholder} />
        </span>}
        <div><strong>{localized(line.title, locale)}</strong>
          <small>{localized(line.option, locale)} · ×{line.qty}</small>
          {showItemImages && !line.sku && <small>{t.unitPrice} <bdi>{money(line.unitPrice, locale)}</bdi></small>}
          {showItemImages && line.sku && <small><bdi>{line.sku}</bdi></small>}
        </div>
      </div>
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
