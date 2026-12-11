import Link from 'next/link'
import { goals } from '@/config/catalog'
import { pathFor, ui } from '@/lib/catalog/copy'
import { compareChoices } from '@/lib/catalog/compare-selection'
import { filterCatalog, type Filters } from '@/lib/catalog/discovery'
import { activeCatalogTaxonomy, categoryQuery, filterValues, listingQuery, type Query } from '@/lib/catalog/listing'
import { inStock, localized, sale } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { catalogContext, resolveCatalogSlugs } from '@/server/modules/catalog/definitions'
import { listPublicBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { CompareTray } from './compare-controls'
import { FiltersPanel, type Facet, type Facets } from './filters'
import { ProductCard } from './product-card'
import { EmptyState } from './empty-state'
import { CatalogBanner } from './catalog-banner'

export { first, type Query } from '@/lib/catalog/listing'

export async function Catalog({ locale, query, section, slug, canonical }: { locale: Locale; query: Query; section?: string; slug?: string; canonical?: string }) {
  const catalog = storefrontCatalog()
  const [products, brands, tree, { categories, attributes }] = await Promise.all([catalog, listPublicBrands(catalog), taxonomy(), catalogContext()])
  const group: Record<string, Facet> = { departments: 'department', categories: 'category', brands: 'brand', goals: 'goal' }
  const mode = section ? group[section] : undefined
  const locked: Partial<Filters> = mode && slug ? { [mode]: slug } : section === 'offers' ? { sale: true } : {}
  const selection = { ...await resolveCatalogSlugs(filterValues(query)), ...locked }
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
  const route = section ? '/' + section + (slug ? '/' + (canonical ?? slug) : '') : '/products'
  const results = filterCatalog(products, selection, brandNames)
  const offers = section === 'offers'
  const t = locale === 'ar'
    ? { shop: 'تسوّق كل المنتجات', search: 'نتائج البحث عن', offers: 'تسوّق التخفيضات الحالية', upTo: 'وفّر حتى', deals: 'تصفّح العروض' }
    : { shop: 'Shop all', search: 'Results for', offers: 'Explore current markdowns', upTo: 'Save up to', deals: 'Shop the offers' }
  const shopDescription = locale === 'ar'
    ? 'منتجات مختارة للعناية والجمال والعافية، لكل يوم.'
    : 'Thoughtful essentials for beauty, wellness and everyday care.'
  const maximumDiscount = offers ? results.reduce((maximum, { product, variant }) => {
    if (product.previewOnly || !inStock(variant) || !sale(variant)) return maximum
    return Math.max(maximum, (variant.compareAt - variant.price) / variant.compareAt)
  }, 0) : 0
  const title = mode && slug && facets[mode]?.[slug] ? localized(facets[mode]?.[slug], locale) : offers ? ui.offers[locale] : t.shop
  const browse = pathFor(locale, '/products')
  const hasFilters = Boolean(listingQuery({ ...selection, q: undefined, sort: undefined }, locked))
  const noResults = locale === 'ar' ? {
    search: 'لا توجد منتجات مطابقة لبحثك', filters: 'لا توجد منتجات تطابق الفلاتر المحددة',
    offers: 'لا توجد عروض حاليًا', collection: 'لا توجد منتجات منشورة في هذه المجموعة حاليًا',
    adjust: 'جرّب إزالة الفلاتر لتوسيع النتائج.', browse: 'تصفّح الأقسام',
  } : {
    search: 'No products match your search', filters: 'No products match these filters',
    offers: 'No offers are available right now', collection: 'This collection has no published products yet',
    adjust: 'Clear the filters to broaden your results.', browse: 'Browse categories',
  }
  const intro = (mode === 'department' || mode === 'category') && tree.find(record => record.code === slug && record.kind === mode && record.active)
  const links = mode === 'department' ? activeCategories.filter(category => categories[category.code]?.department === slug) : []
  const bannerDescription = offers ? (locale === 'ar' ? 'عروض المنتجات المتاحة حاليًا.' : 'Current offers on available products.') : intro ? localized(intro.intro, locale) : !section && !selection.q ? shopDescription : selection.q ? `${t.search} “${selection.q}”` : undefined
  const bannerImage = intro ? intro.image : undefined
  return <div className="catalog-page">
    <CatalogBanner locale={locale} title={selection.q && !section ? `${t.search} “${selection.q}”` : title}
      breadcrumb={mode && slug ? title : offers ? ui.offers[locale] : ui.catalog[locale]} description={bannerDescription}
      count={results.length} image={bannerImage} offer={offers} highestDiscount={maximumDiscount || undefined} />
    {links.length > 0 && <nav className="category-strip" aria-label={ui.category[locale]}>{links.map(item =>
      <Link key={item.code} href={pathFor(locale, '/categories/' + (item.slug ?? item.code)) + categoryQuery(selection, item.code)}>{localized(item.label, locale)}</Link>)}</nav>}
    <div className="catalog-layout">
      <FiltersPanel key={JSON.stringify(selection)} locale={locale} action={pathFor(locale, route)} products={products}
        facets={facets} categories={categories} skinField={attributes.skinType} selection={selection} locked={locked} results={results.length} />
      <div id="catalog-results" className={'catalog-content' + (offers ? ' catalog-content--offers' : '')} tabIndex={-1}>
        {!results.length ? <EmptyState variant="informational" icon={hasFilters ? 'filter' : selection.q ? 'search' : offers ? 'tag' : 'shopping-bag'}
          title={hasFilters ? noResults.filters : selection.q ? noResults.search : offers ? noResults.offers : noResults.collection}
          description={hasFilters ? noResults.adjust : undefined}
          action={hasFilters ? <Link className="button" href={pathFor(locale, route) + listingQuery({ q: selection.q, sort: selection.sort }, locked)}>
            {ui.clear[locale]}</Link> : <Link className="button" href={browse}>{t.shop}</Link>}
          secondary={<Link href={pathFor(locale, '/categories')}>{noResults.browse}</Link>} /> :
          <div className="product-grid">{results.map(({ product, variant, optionCount }, index) =>
            <ProductCard key={product.id} product={product} variant={variant} optionCount={optionCount} locale={locale}
              brand={brandNames[product.brand ?? '']} eager={index < 4} showSavings={offers} />)}</div>}
      </div>
    </div>
    <CompareTray locale={locale} catalog={compareChoices(products, locale)} />
  </div>
}
