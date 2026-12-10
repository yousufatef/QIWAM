import Image from 'next/image'
import Link from 'next/link'
import { categories, goals } from '@/config/catalog'
import { pathFor, ui } from '@/lib/catalog/copy'
import { compareChoices } from '@/lib/catalog/compare-selection'
import { filterCatalog, type Filters } from '@/lib/catalog/discovery'
import { activeCatalogTaxonomy, categoryQuery, filterValues, listingQuery, type Query } from '@/lib/catalog/listing'
import { inStock, localized, sale } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { CompareTray } from './compare-controls'
import { FiltersPanel, type Facet, type Facets } from './filters'
import { ProductCard } from './product-card'
import { StoreIcon } from './icons'

export { first, type Query } from '@/lib/catalog/listing'

export async function Catalog({ locale, query, section, slug }: { locale: Locale; query: Query; section?: string; slug?: string }) {
  const catalog = storefrontCatalog()
  const [products, brands, tree] = await Promise.all([catalog, listPublicBrands(catalog), taxonomy()])
  const group: Record<string, Facet> = { departments: 'department', categories: 'category', brands: 'brand', goals: 'goal' }
  const mode = section ? group[section] : undefined
  const locked: Partial<Filters> = mode && slug ? { [mode]: slug } : section === 'offers' ? { sale: true } : {}
  const selection = { ...filterValues(query), ...locked }
  if (selection.category && selection.department && categories[selection.category]?.department !== selection.department) {
    if (mode === 'category') selection.department = categories[selection.category]?.department
    else selection.category = undefined
  }
  const { departments, categories: activeCategories } = activeCatalogTaxonomy(tree)
  const brandNames = Object.fromEntries(brands.map(brand => [brand.slug, brand.name]))
  const facets: Facets = {
    department: Object.fromEntries(departments.map(item => [item.code, item.label])),
    category: Object.fromEntries(activeCategories.map(item => [item.code, item.label])),
    brand: brandNames,
    goal: Object.fromEntries(Object.entries(goals).filter(([goal]) => products.some(product => product.goals.includes(goal)))),
  }
  const route = section ? '/' + section + (slug ? '/' + slug : '') : '/products'
  const results = filterCatalog(products, selection, brandNames)
  const offers = section === 'offers'
  const t = locale === 'ar'
    ? { shop: 'تسوّق كل المنتجات', search: 'نتائج البحث عن', offers: 'تسوّق التخفيضات الحالية', empty: 'لا توجد عروض تطابق اختياراتك.', upTo: 'وفّر حتى', deals: 'تصفّح العروض' }
    : { shop: 'Shop all products', search: 'Results for', offers: 'Explore current markdowns', empty: 'No offers match your selection.', upTo: 'Save up to', deals: 'Shop the offers' }
  const maximumDiscount = offers ? results.reduce((maximum, { product, variant }) => {
    if (product.previewOnly || !inStock(variant) || !sale(variant)) return maximum
    return Math.max(maximum, (variant.compareAt - variant.price) / variant.compareAt)
  }, 0) : 0
  const title = mode && slug && facets[mode]?.[slug] ? localized(facets[mode]?.[slug], locale) : offers ? ui.offers[locale] : t.shop
  const browse = pathFor(locale, '/products')
  const intro = (mode === 'department' || mode === 'category') && tree.find(record => record.code === slug && record.kind === mode && record.active)
  const links = mode === 'department' ? activeCategories.filter(category => categories[category.code]?.department === slug) : []
  return <div className="catalog-page">
    <header className={'catalog-heading' + (intro ? ' catalog-heading--department' : '') + (offers ? ' catalog-heading--offers' : '')}>
      <div>
        {section && !offers && <Link href={browse} className="catalog-parent">{ui.catalog[locale]}</Link>}
        <h1>{selection.q && !section ? <>{t.search} <bdi>“{selection.q}”</bdi></> : title}</h1>
        {selection.q && section && <p>{t.search} <bdi>“{selection.q}”</bdi></p>}
        {offers && !selection.q && <p>{t.offers}</p>}
        {offers && results.length > 0 && <a className="button offer-browse" href="#catalog-results">{t.deals}<StoreIcon name="chevron-down" /></a>}
        {intro && localized(intro.intro, locale) && <p>{localized(intro.intro, locale)}</p>}
      </div>
      {!section && !selection.q && <nav className="catalog-directories" aria-label={ui.catalog[locale]}>
        <Link href={pathFor(locale, '/categories') + listingQuery(selection)}>{ui.categories[locale]}</Link>
        <Link href={pathFor(locale, '/brands') + listingQuery(selection)}>{ui.brands[locale]}</Link>
      </nav>}
      {intro && intro.image && <Image src={intro.image.url} alt={localized(intro.image.alt, locale)} width={520} height={220} loading="eager" unoptimized />}
      {maximumDiscount >= .01 && <div className="offer-savings">
        <StoreIcon name="tag" /><span>{t.upTo}</span>
        <strong><bdi>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', { style: 'percent' }).format(maximumDiscount)}</bdi></strong>
      </div>}
    </header>
    {links.length > 0 && <nav className="category-strip" aria-label={ui.category[locale]}>{links.map(item =>
      <Link key={item.code} href={pathFor(locale, '/categories/' + item.code) + categoryQuery(selection, item.code)}>{localized(item.label, locale)}</Link>)}</nav>}
    <div className="catalog-layout">
      <FiltersPanel key={JSON.stringify(selection)} locale={locale} action={pathFor(locale, route)} products={products}
        facets={facets} selection={selection} locked={locked} results={results.length} />
      <div id="catalog-results" className={'catalog-content' + (offers ? ' catalog-content--offers' : '')} tabIndex={-1}>
        {!results.length ? <div className="empty-state store-empty">
          {offers && <span className="store-empty-icon"><StoreIcon name="shopping-bag" /></span>}
          <p>{offers ? t.empty : ui.empty[locale]}</p>
          {offers && !listingQuery(selection, locked) ? <Link className="button" href={browse}>{t.shop}</Link> :
            <Link className="button secondary" href={pathFor(locale, route)}>{ui.clear[locale]}</Link>}</div> :
          <div className="product-grid">{results.map(({ product, variant, optionCount }, index) =>
            <ProductCard key={product.id} product={product} variant={variant} optionCount={optionCount} locale={locale}
              brand={brandNames[product.brand ?? '']} eager={index < 4} showSavings={offers} />)}</div>}
      </div>
    </div>
    <CompareTray locale={locale} catalog={compareChoices(products, locale)} />
  </div>
}
