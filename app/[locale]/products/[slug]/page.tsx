import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { attributes, categories, factDefinitions, flavorLabels, productForms } from '@/config/catalog'
import { first, type Query } from '@/components/store/catalog'
import { ComparePicker, CompareToggle } from '@/components/store/compare-controls'
import { compareChoices } from '@/lib/catalog/compare-selection'
import { WishlistToggle } from '@/components/store/wishlist'
import { previewAvailability, ProductCard, productHref } from '@/components/store/product-card'
import { ProductGallery } from '@/components/store/product-gallery'
import { Purchase } from '@/components/store/product-purchase'
import { RecordProductView } from '@/components/store/recently-viewed'
import { measure, money, pathFor, stockAvailability, storefrontLocale, ui, variantLabel } from '@/lib/catalog/copy'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { defaultVariant, inStock, labelFacts, localized, pricePerServing, sale, servingSize, servings, sortedVariants } from '@/lib/catalog/rules'
import type { Variant } from '@/lib/catalog/types'
import { listBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'

export const dynamic = 'force-dynamic'
const loadProduct = cache(async (slug: string) => (await storefrontCatalog(slug))[0])
const copy = {
  en: { sku: 'SKU', details: 'Specifications', description: 'Description', related: 'You may also like', bestBefore: 'Best before', save: 'Save', texture: 'Texture', skinFeel: 'Skin feel', use: 'Intended use', vitaminCForm: 'Vitamin C form', shipping: 'Shipping and delivery', returns: 'Returns and refunds' },
  ar: { sku: 'رمز المنتج', details: 'المواصفات', description: 'الوصف', related: 'قد يعجبك أيضًا', bestBefore: 'يفضل استخدامه قبل', save: 'خصم', texture: 'القوام', skinFeel: 'الملمس على البشرة', use: 'الاستخدام', vitaminCForm: 'شكل فيتامين سي', shipping: 'الشحن والتوصيل', returns: 'الاسترجاع والاسترداد' },
}
const packKey = (item: Variant) => [item.pack?.amount, item.pack?.unit, item.scent?.en].join('/')
const packLabel = (item: Variant, locale: 'en' | 'ar') => [measure(item.pack, locale), localized(item.scent, locale)].filter(Boolean).join(' · ')

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale: segment, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) return {}
  const product = await loadProduct(slug)
  if (!product) return {}
  return catalogMetadata(locale, '/products/' + slug, localized(product.title, locale), localized(product.description, locale))
}

export default async function ProductPage({ params, searchParams }: {
  params: Promise<{ locale: string; slug: string }>; searchParams: Promise<Query>;
}) {
  const { locale: segment, slug } = await params
  const locale = storefrontLocale(segment)
  if (!locale) notFound()
  const query = await searchParams
  const [product, brands, tree, catalog] = await Promise.all([loadProduct(slug), listBrands(), taxonomy(), storefrontCatalog()])
  if (!product) notFound()
  const variant = defaultVariant(product.variants, first(query.v) ?? first(query.sku))
  if (!variant) notFound()
  const t = copy[locale]
  const discount = sale(variant) ? Math.round(100 * (variant.compareAt - variant.price) / variant.compareAt) : 0
  const percent = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' })
  const category = categories[product.category]
  const categoryLabel = tree.find(record => record.kind === 'category' && record.code === product.category)?.label ?? category?.label ?? product.categoryLabel
  const brand = brands.find(item => item.slug === product.brand)
  const per = pricePerServing(product, variant)
  const serving = localized(servingSize(product, variant), locale)
  const servingsCount = servings(product, variant)
  const variantImageUrls = new Set(variant.images.map(image => image.url))
  const gallery = [...variant.images, ...product.images.filter(image => !variantImageUrls.has(image.url))]
  const facts = labelFacts(product, variant)
  const options = sortedVariants(product.variants)
  const requestedQuantity = Number(first(query.qty))
  const initialQuantity = Number.isInteger(requestedQuantity) && requestedQuantity > 0 ? requestedQuantity : 1
  const flavors = [...new Set(options.map(option => option.flavor))]
  const configuredOptions = options.some(option => option.optionLabels?.length)
  const packs = [...new Map(options.map(option => [packKey(option), option])).values()]
  const comparison = compareChoices(catalog.filter(item => item.category === product.category), locale)
  const anchor = comparison.find(item => item.slug === slug)
  const title = localized(product.title, locale)
  const description = localized(product.description, locale)
  const subtitle = localized(product.subtitle, locale)
  const wishlist = <WishlistToggle slug={slug} title={title} locale={locale} />
  const canPurchase = !product.previewOnly && inStock(variant)
  const related = catalog.filter(other => other.id !== product.id && other.department === product.department)
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0, 4)
  const optionLink = (candidate: Variant | undefined, label: string, current: boolean) => {
    return candidate ?
      <Link className={'option' + (current ? ' option--selected' : '')} aria-current={current ? 'true' : undefined}
        href={productHref(locale, product, candidate)} scroll={false}>{label}{!product.previewOnly && !inStock(candidate) && <small>· {ui.soldOut[locale]}</small>}</Link> :
      <button className="option" type="button" disabled>{label}</button>
  }
  return <article className="product-page">
    <RecordProductView slug={slug} title={product.title} />
    <nav className="breadcrumb" aria-label={ui.category[locale]}>
      <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link><span aria-hidden="true">/</span>
      <Link href={pathFor(locale, '/categories/' + (product.categorySlug ?? product.category))}>{localized(categoryLabel, locale)}</Link>
    </nav>
    <div className="product-detail-grid">
      <header className="product-heading">
        {brand ? <Link href={pathFor(locale, '/brands/' + brand.publicSlug)}>{localized(brand.name, locale)}</Link> :
          <span className="muted">{localized(product.typeLabel ?? category?.types[product.type], locale)}</span>}
        <h1>{title}</h1>
        {subtitle && subtitle !== description && <p>{subtitle}</p>}
      </header>
      <div className="product-gallery-area">
        <ProductGallery key={variant.id} images={gallery} locale={locale} department={product.department} />
        <div className="product-wishlist-overlay">{wishlist}</div>
      </div>
      <div className="purchase-panel">
        <div className="product-purchase-details">
          <div className="row detail-price">
            <strong>{money(variant.price, locale)}</strong>
            {sale(variant) && <del><bdi>{money(variant.compareAt, locale)}</bdi></del>}
            {discount > 0 && <span className="detail-saving">{t.save} <bdi>{percent.format(discount / 100)}</bdi></span>}
          </div>
          <div className="row detail-stock"><span className={'stock-label' + (inStock(variant) ? ' stock-label--on' : '')}>
            {product.previewOnly ? previewAvailability[locale] : stockAvailability(variant.stock, locale)}</span>
            {!configuredOptions && packs.length === 1 && Boolean(packLabel(variant, locale)) && <small className="detail-pack">{packLabel(variant, locale)}</small>}
            {per !== undefined && <small className="detail-serving">{ui.perServing[locale]} · {money(per, locale)}</small>}</div>
          {!configuredOptions && flavors.length > 1 && <section aria-label={ui.flavor[locale]}>
            <h2>{ui.flavor[locale]}</h2>
            <div className="row">{flavors.map(flavor => {
              const matches = options.filter(option => option.flavor === flavor)
              const candidate = matches.find(option => inStock(option) && packKey(option) === packKey(variant)) ??
                matches.find(inStock) ?? matches.find(option => packKey(option) === packKey(variant)) ?? matches[0]
              return <span key={flavor ?? 'none'}>{optionLink(flavor === variant.flavor ? variant : candidate,
                flavor ? localized(candidate?.flavorLabel ?? flavorLabels[flavor], locale) : ui.all[locale], flavor === variant.flavor)}</span>
            })}</div>
          </section>}
          {!configuredOptions && packs.length > 1 && <section aria-label={ui.pack[locale]}>
            <h2>{ui.pack[locale]}</h2>
            <div className="row">{packs.map(pack => {
              const match = options.find(option => packKey(option) === packKey(pack) && option.flavor === variant.flavor)
              return <span key={packKey(pack)}>{optionLink(match, packLabel(pack, locale), packKey(pack) === packKey(variant))}</span>
            })}</div>
          </section>}
          {configuredOptions && <section aria-label={ui.variant[locale]}>
            <h2>{ui.variant[locale]}</h2>
            <div className="row">{options.map(option => <span key={option.id}>{optionLink(option, variantLabel(option, locale), option.id === variant.id)}</span>)}</div>
          </section>}
          {canPurchase && <Purchase key={variant.id + ':' + initialQuantity} locale={locale} id={variant.id}
            max={Math.min(20, variant.stock ?? 20)} price={variant.price} initialQuantity={initialQuantity} wishlist={wishlist} />}
        </div>
        {!product.previewOnly && <div className="product-policy-links">
          <Link href={pathFor(locale, '/shipping-and-delivery')}>{t.shipping}</Link>
          <Link href={pathFor(locale, '/returns-and-refunds')}>{t.returns}</Link>
        </div>}
        <div className="row product-detail-actions">
          <CompareToggle slug={slug} locale={locale} />
          {anchor && <ComparePicker locale={locale} anchor={{ ...anchor, sku: variant.sku }} choices={comparison} />}
          {!canPurchase && wishlist}
        </div>
        {description && <details className="product-disclosure product-overview" open={description.length <= 320}>
          <summary>{t.description}</summary><p className="product-description">{description}</p>
        </details>}
      </div>
    </div>
    <div className="product-information">
      <section className="panel">
        <h2>{t.details}</h2>
        <dl className="detail-facts">
          <div><dt>{t.sku}</dt><dd><bdi>{variant.sku}</bdi></dd></div>
          {product.form && <div><dt>{ui.type[locale]}</dt><dd>{productForms[product.form][locale]}</dd></div>}
          {variant.packCount !== undefined && <div><dt>{ui.packCount[locale]}</dt><dd>{variant.packCount}</dd></div>}
          {variant.bestBefore && <div><dt>{t.bestBefore}</dt><dd><bdi>{variant.bestBefore}</bdi></dd></div>}
          {variant.verifiedVitaminC && <>
            <div><dt>{t.vitaminCForm}</dt><dd><bdi>{variant.verifiedVitaminC.form[locale]}</bdi></dd></div>
            <div><dt>{attributes.concentration.label[locale]}</dt>
              <dd><bdi>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG',
                { style: 'percent', maximumSignificantDigits: 16 }).format(variant.verifiedVitaminC.concentration / 100)}</bdi></dd></div>
          </>}
          {(['texture', 'skinFeel', 'intendedUse'] as const).map((field, index) => localized(product[field], locale) &&
            <div key={field}><dt>{[t.texture, t.skinFeel, t.use][index]}</dt><dd>{localized(product[field], locale)}</dd></div>)}
          {typeof product.attributes.spf === 'number' && <div><dt>{attributes.spf.label[locale]}</dt><dd>{product.attributes.spf}{product.attributes.spfPlus === true ? '+' : ''}</dd></div>}
          {Object.entries(product.attributes).filter(([key]) => key !== 'spf' && key !== 'spfPlus').map(([code, value]) => {
            const field = product.attributeDefinitions?.[code] ?? attributes[code]
            if (!field || value === false) return null
            const display = (field.kind === 'single' || field.kind === 'multiple')
              ? (Array.isArray(value) ? value : [String(value)]).map(item => field.choices?.[item]?.[locale]).filter(Boolean).join(' · ')
              : typeof value === 'boolean' ? '✓' : value + (field.kind === 'number' && field.unit ? field.unit : '')
            return <div key={code}><dt>{field.label[locale]}</dt><dd>{display}</dd></div>
          })}
        </dl>
        {(['ingredients', 'directions', 'warnings'] as const).map(field => localized(product[field], locale) &&
          <details className="product-disclosure" key={field}><summary>{ui[field][locale]}</summary><p>{localized(product[field], locale)}</p></details>)}
      </section>
      {(facts.length > 0 || serving || servingsCount !== undefined) && <section className="panel">
        <h2>{ui.facts[locale]}</h2>
        <dl className="detail-facts">
          {serving && <div><dt>{ui.servingSize[locale]}</dt><dd>{serving}</dd></div>}
          {servingsCount !== undefined && <div><dt>{ui.servings[locale]}</dt><dd>{servingsCount}</dd></div>}
        </dl>
        {facts.length > 0 && <table><tbody>{facts.map(fact => <tr key={fact.code}>
          <th scope="row">{factDefinitions[fact.code]?.label[locale] ?? fact.code}</th><td>{measure(fact, locale)}</td>
        </tr>)}</tbody></table>}
      </section>}
    </div>
    {related.length > 0 && <section className="home-section"><h2>{t.related}</h2><div className="product-grid">
      {related.flatMap(item => {
        const chosen = defaultVariant(item.variants)
        return chosen ? [<ProductCard key={item.id} product={item} variant={chosen} locale={locale} brand={brands.find(brand => brand.slug === item.brand)?.name} />] : []
      })}
    </div></section>}
  </article>
}
