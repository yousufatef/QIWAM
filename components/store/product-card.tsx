import Link from 'next/link'
import { categories } from '@/config/catalog'
import { money, pathFor, ui, variantLabel } from '@/lib/catalog/copy'
import { countListingOptions } from '@/lib/catalog/discovery'
import { listingBadges, listingImages } from '@/lib/catalog/listing-card'
import { inStock, localized, sale } from '@/lib/catalog/rules'
import type { Copy, Locale, PublicProduct, Variant } from '@/lib/catalog/types'
import { ProductCardMedia } from './product-card-media'
import { WishlistToggle } from './wishlist'

export function productHref(locale: Locale, product: PublicProduct, variant: Variant) {
  return pathFor(locale, '/products/' + product.slug) + '?v=' + encodeURIComponent(variant.sku)
}

const optionLabels = {
  en: { flavors: 'Available flavors', variants: 'Available options' },
  ar: { flavors: 'النكهات المتوفرة', variants: 'الخيارات المتوفرة' },
}

export function ProductCard({ product, variant, locale, brand, eager, showSavings, optionCount = countListingOptions(product.variants) }: {
  product: PublicProduct; variant: Variant; locale: Locale; brand?: Copy; optionCount?: ReturnType<typeof countListingOptions>;
  eager?: boolean; showSavings?: boolean;
}) {
  const { primary, secondary } = listingImages(product, variant)
  const badges = listingBadges(product, variant)
  const available = inStock(variant)
  const title = localized(product.title, locale)
  const href = productHref(locale, product, variant)
  const option = optionCount.flavors > 1 ? 'flavors' : 'variants'
  const discount = sale(variant) ? Math.round(100 * (variant.compareAt - variant.price) / variant.compareAt) : 0
  const percent = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' })
  return <article className="product-card">
    <div className="product-visual">
      <ProductCardMedia href={href} title={title} locale={locale} department={product.department} primary={primary} secondary={secondary} eager={eager} />
      {badges.sale && <span className="sale-tag">{discount ? <>
        <span className="visually-hidden">{ui.offers[locale]} </span><bdi>{percent.format(-discount / 100)}</bdi>
      </> : ui.offers[locale]}</span>}
      <WishlistToggle slug={product.slug} title={title} locale={locale} />
    </div>
    <div className="product-body">
      <div className="product-card-title">
        <h3><Link href={href}>{title}</Link></h3>
        <div className="product-price">
          {sale(variant) && <del className="product-offer-price"><bdi>{money(variant.compareAt, locale)}</bdi></del>}
          <strong className="product-current-price"><bdi>{money(variant.price, locale)}</bdi></strong>
        </div>
      </div>
      <small className="product-card-meta">{localized(brand, locale) || localized(product.typeLabel ?? categories[product.category]?.types[product.type], locale)}</small>
      <small>{variantLabel(variant, locale)}{optionCount[option] > 1 && <> · {optionLabels[locale][option]} <bdi>{optionCount[option]}</bdi></>}</small>
      {(product.previewOnly || !available) && <small>{product.previewOnly ? previewAvailability[locale] : ui.soldOut[locale]}</small>}
      {showSavings && badges.sale && sale(variant) && <span className="product-card-savings">
        {locale === 'ar' ? 'وفّر' : 'Save'} <bdi>{money(variant.compareAt - variant.price, locale)}</bdi>
      </span>}
    </div>
  </article>
}

export const previewAvailability = { en: 'Preview only', ar: 'للمعاينة فقط' }
