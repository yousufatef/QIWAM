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
import { measure, money, pathFor, stockAvailability, storefrontLocale, ui, variantLabel } from '@/lib/catalog/copy'
import { catalogMetadata } from '@/lib/catalog/metadata'
import { defaultVariant, inStock, labelFacts, localized, pricePerServing, sale, servingSize, servings, sortedVariants } from '@/lib/catalog/rules'
import type { Variant } from '@/lib/catalog/types'
import { listBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'

export const dynamic = 'force-dynamic'
const loadProduct = cache(async (slug: string) => (await storefrontCatalog(slug))[0])
const copy = {
  en: { sku: 'SKU', details: 'Product details', related: 'You may also like', bestBefore: 'Best before', save: 'Save', texture: 'Texture', skinFeel: 'Skin feel', use: 'Intended use', vitaminCForm: 'Vitamin C form' },
  ar: { sku: 'رمز المنتج', details: 'تفاصيل المنتج', related: 'قد يعجبك أيضًا', bestBefore: 'يفضل استخدامه قبل', save: 'خصم', texture: 'القوام', skinFeel: 'الملمس على البشرة', use: 'الاستخدام', vitaminCForm: 'شكل فيتامين سي' },
}
const packKey = (item: Variant) => [item.pack.amount, item.pack.unit, item.scent?.en].join('/')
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
  const variant = defaultVariant(product.variants, first(query.v))
  if (!variant) notFound()
  const t = copy[locale]
  const category = categories[product.category]
  const categoryLabel = tree.find(record => record.kind === 'category' && record.code === product.category)?.label ?? category.label
  const brand = brands.find(item => item.slug === product.brand)
  const per = pricePerServing(product, variant)
  const serving = localized(servingSize(product, variant), locale)
  const servingsCount = servings(product, variant)
  const gallery = variant.images.length ? variant.images : product.images
  const facts = labelFacts(product, variant)
  const options = sortedVariants(product.variants)
  const requestedQuantity = Number(first(query.qty))
  const initialQuantity = Number.isInteger(requestedQuantity) && requestedQuantity > 0 ? requestedQuantity : 1
  const flavors = [...new Set(options.map(option => option.flavor))]
  const packs = [...new Map(options.map(option => [packKey(option), option])).values()]
  const comparison = compareChoices(catalog.filter(item => item.category === product.category), locale)
  const anchor = comparison.find(item => item.slug === slug)
  const related = catalog.filter(other => other.id !== product.id && other.department === product.department)
    .sort((a, b) => Number(b.category === product.category) - Number(a.category === product.category)).slice(0, 4)
  const optionLink = (candidate: Variant | undefined, label: string, current: boolean) => {
    return candidate ?
      <Link className={'option' + (current ? ' option--selected' : '')} aria-current={current ? 'true' : undefined}
        href={productHref(locale, product, candidate)}>{label}{!product.previewOnly && !inStock(candidate) && <small>· {ui.soldOut[locale]}</small>}</Link> :
      <button className="option" type="button" disabled>{label}</button>
  }
  return <article className="product-page">
    <nav className="breadcrumb" aria-label={ui.category[locale]}>
      <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link><span aria-hidden="true">/</span>
      <Link href={pathFor(locale, '/categories/' + product.category)}>{localized(categoryLabel, locale)}</Link>
    </nav>
    <div className="product-detail-grid">
      <ProductGallery key={variant.id} images={gallery} locale={locale} department={product.department} />
      <div className="purchase-panel">
        <header>
          {brand ? <Link href={pathFor(locale, '/brands/' + brand.slug)}>{localized(brand.name, locale)}</Link> :
            <span className="muted">{category.types[product.type][locale]}</span>}
          <h1>{localized(product.title, locale)}</h1>
          {localized(product.subtitle, locale) && <p>{localized(product.subtitle, locale)}</p>}
        </header>
        <div className="row detail-price">
          <strong>{money(variant.price, locale)}</strong>
          {sale(variant) && <><del>{money(variant.compareAt, locale)}</del>
            <span className="detail-saving">{t.save} {Math.round(100 * (variant.compareAt - variant.price) / variant.compareAt)}%</span></>}
        </div>
        <div className="row"><span className={'stock-label' + (inStock(variant) ? ' stock-label--on' : '')}>
          {product.previewOnly ? previewAvailability[locale] : stockAvailability(variant.stock, locale)}</span>
          <small>{t.sku} <bdi>{variant.sku}</bdi></small></div>
        {per !== undefined && <small>{ui.perServing[locale]} · {money(per, locale)}</small>}
        {flavors.length > 1 && <section aria-label={ui.flavor[locale]}>
          <h2>{ui.flavor[locale]}</h2>
          <div className="row">{flavors.map(flavor => {
            const matches = options.filter(option => option.flavor === flavor)
            const candidate = matches.find(option => inStock(option) && packKey(option) === packKey(variant)) ??
              matches.find(inStock) ?? matches.find(option => packKey(option) === packKey(variant)) ?? matches[0]
            return <span key={flavor ?? 'none'}>{optionLink(flavor === variant.flavor ? variant : candidate,
              flavor ? localized(flavorLabels[flavor], locale) : ui.all[locale], flavor === variant.flavor)}</span>
          })}</div>
        </section>}
        <section aria-label={ui.pack[locale]}>
          <h2>{ui.pack[locale]}</h2>
          <div className="row">{packs.map(pack => {
            const match = options.find(option => packKey(option) === packKey(pack) && option.flavor === variant.flavor)
            return <span key={packKey(pack)}>{optionLink(match, packLabel(pack, locale), packKey(pack) === packKey(variant))}</span>
          })}</div>
        </section>
        {!product.previewOnly && <Purchase key={variant.id + ':' + initialQuantity} locale={locale} id={variant.id}
          max={Math.min(20, variant.stock ?? 20)} price={variant.price} option={variantLabel(variant, locale)} initialQuantity={initialQuantity} />}
        <div className="row">
          <CompareToggle slug={slug} locale={locale} />
          {anchor && <ComparePicker locale={locale} anchor={{ ...anchor, sku: variant.sku }} choices={comparison} />}
          <WishlistToggle slug={slug} title={localized(product.title, locale)} locale={locale} />
        </div>
      </div>
    </div>
    <div className="product-information">
      <section className="panel">
        <h2>{t.details}</h2>
        {localized(product.description, locale) && <p>{localized(product.description, locale)}</p>}
        <dl className="detail-facts">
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
            const field = attributes[code]
            if (!field || value === false) return null
            const display = (field.kind === 'single' || field.kind === 'multiple')
              ? (Array.isArray(value) ? value : [String(value)]).map(item => field.choices[item]?.[locale]).filter(Boolean).join(' · ')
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
