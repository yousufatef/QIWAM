import Image from 'next/image'
import Link from 'next/link'
import { attributes, categories } from '@/config/catalog'
import { money, pathFor, ui, variantLabel } from '@/lib/catalog/copy'
import { inStock, localized, pricePerServing, sale } from '@/lib/catalog/rules'
import type { Copy, Locale, PublicProduct, Variant } from '@/lib/catalog/types'
import { QuickAdd } from './bag'
import { CompareToggle } from './compare-controls'

export function productHref(locale: Locale, product: PublicProduct, variant: Variant) {
  return pathFor(locale, '/products/' + product.slug) + '?v=' + encodeURIComponent(variant.sku)
}

export function MediaFallback() {
  return <span className="media-fallback" aria-hidden="true"><span className="brand-mark"><i /><i /><i /></span></span>
}

export function ProductCard({ product, variant, locale, brand }: { product: PublicProduct; variant: Variant; locale: Locale; brand?: Copy }) {
  const image = variant.images[0] ?? product.images[0]
  const per = pricePerServing(product, variant)
  const title = localized(product.title, locale)
  const href = productHref(locale, product, variant)
  const useMode = product.attributes.useMode
  const useField = attributes.useMode
  return <article className="product-card">
    <Link className="product-media" href={href} aria-label={title} data-department={product.department}>
      {image ? <Image src={image.url} width={448} height={390} alt={localized(image.alt, locale)} unoptimized /> : <MediaFallback />}
      {sale(variant) && <span className="sale-tag">{ui.offers[locale]}</span>}
    </Link>
    <div className="product-body">
      <small>{localized(brand, locale) || categories[product.category].types[product.type][locale]}</small>
      <h3><Link href={href}>{title}</Link></h3>
      <small>{variantLabel(variant, locale)}</small>
      {typeof useMode === 'string' && useField.kind === 'single' && <small>{useField.choices[useMode]?.[locale]}</small>}
      <div className="row product-price"><strong>{money(variant.price, locale)}</strong>
        {sale(variant) && <del>{money(variant.compareAt, locale)}</del>}</div>
      {per !== undefined && <small>{ui.perServing[locale]} · {money(per, locale)}</small>}
      {product.previewOnly ? <small>{previewAvailability[locale]}</small> :
        <small>{ui[inStock(variant) ? 'inStock' : 'soldOut'][locale]}</small>}
      <div className="product-actions">
        {inStock(variant) && <QuickAdd locale={locale} variantId={variant.id} price={variant.price} />}
        <CompareToggle slug={product.slug} locale={locale} />
      </div>
    </div>
  </article>
}

export const previewAvailability = { en: 'Preview only', ar: 'للمعاينة فقط' }
