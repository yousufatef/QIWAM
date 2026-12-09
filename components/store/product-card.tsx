import Link from 'next/link'
import { attributes, categories } from '@/config/catalog'
import { money, pathFor, ui, variantLabel } from '@/lib/catalog/copy'
import { countListingOptions } from '@/lib/catalog/discovery'
import { listingBadges, listingImages } from '@/lib/catalog/listing-card'
import { inStock, localized, sale } from '@/lib/catalog/rules'
import type { Copy, Locale, PublicProduct, Variant } from '@/lib/catalog/types'
import { QuickAdd } from './bag'
import { CompareToggle } from './compare-controls'
import { ProductCardMedia } from './product-card-media'
import { WishlistToggle } from './wishlist'

export function productHref(locale: Locale, product: PublicProduct, variant: Variant) {
  return pathFor(locale, '/products/' + product.slug) + '?v=' + encodeURIComponent(variant.sku)
}

const optionLabels = {
  en: { flavors: 'Available flavors', variants: 'Available options' },
  ar: { flavors: 'النكهات المتوفرة', variants: 'الخيارات المتوفرة' },
}

export function ProductCard({ product, variant, locale, brand, optionCount = countListingOptions(product.variants) }: {
  product: PublicProduct; variant: Variant; locale: Locale; brand?: Copy; optionCount?: ReturnType<typeof countListingOptions>;
}) {
  const { primary, secondary } = listingImages(product, variant)
  const badges = listingBadges(product, variant)
  const available = inStock(variant)
  const title = localized(product.title, locale)
  const href = productHref(locale, product, variant)
  const useMode = product.attributes.useMode
  const useField = attributes.useMode
  const option = optionCount.flavors > 1 ? 'flavors' : 'variants'
  return <article className="product-card">
    <ProductCardMedia href={href} title={title} locale={locale} department={product.department} primary={primary} secondary={secondary} />
    <div className="product-body">
      {badges.sale && <div className="product-badges">
        <span className="sale-tag">{ui.offers[locale]}</span>
      </div>}
      <small>{localized(brand, locale) || categories[product.category].types[product.type][locale]}</small>
      <h3><Link href={href}>{title}</Link></h3>
      <small>{variantLabel(variant, locale)}</small>
      {optionCount[option] > 1 && <small className="product-option-count">{optionLabels[locale][option]} · <bdi>{optionCount[option]}</bdi></small>}
      {typeof useMode === 'string' && useField.kind === 'single' && <small>{useField.choices[useMode]?.[locale]}</small>}
      <div className="row product-price"><strong className="product-current-price">{money(variant.price, locale)}</strong>
        {sale(variant) && <del className="product-offer-price">{money(variant.compareAt, locale)}</del>}</div>
      {product.previewOnly ? <small>{previewAvailability[locale]}</small> :
        <small className={available ? 'product-availability product-availability--available' : 'product-availability'}>
          {ui[available ? 'inStock' : 'soldOut'][locale]}
          {available && <span className="product-availability-dot" aria-hidden="true" />}
        </small>}
      <div className="product-actions">
        {available && <QuickAdd locale={locale} variantId={variant.id} price={variant.price} iconOnly productTitle={title} />}
        <CompareToggle slug={product.slug} locale={locale} iconOnly productTitle={title} />
        <WishlistToggle slug={product.slug} title={title} locale={locale} />
      </div>
    </div>
  </article>
}

export const previewAvailability = { en: 'Preview only', ar: 'للمعاينة فقط' }
