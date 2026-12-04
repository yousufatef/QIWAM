import Image from 'next/image'
import Link from 'next/link'
import { categories, goals } from '@/config/catalog'
import { pathFor, ui } from '@/lib/catalog/copy'
import { compareChoices } from '@/lib/catalog/compare-selection'
import { filterCatalog, type Filters } from '@/lib/catalog/discovery'
import { activeCatalogTaxonomy, categoryQuery, filterValues, listingQuery, type Query } from '@/lib/catalog/listing'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { CompareTray } from './compare-controls'
import { FiltersPanel, type Facet, type Facets } from './filters'
import { ProductCard } from './product-card'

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
  const title = mode && slug && facets[mode]?.[slug] ? localized(facets[mode]?.[slug], locale) : section === 'offers' ? ui.offers[locale] : ui.catalog[locale]
  const route = section ? '/' + section + (slug ? '/' + slug : '') : '/products'
  const results = filterCatalog(products, selection, brandNames)
  const intro = (mode === 'department' || mode === 'category') && tree.find(record => record.code === slug && record.kind === mode && record.active)
  const links = mode === 'department' ? activeCategories.filter(category => categories[category.code]?.department === slug) : []
  return <div className="catalog-page">
    <header className={intro ? 'catalog-heading catalog-heading--department' : 'catalog-heading'}>
      <div><Link href={pathFor(locale, '/products') + listingQuery(selection)} className="catalog-parent">{ui.catalog[locale]}</Link>
        <h1>{title}</h1>
        {selection.q && <p>{ui.search[locale]}: <bdi>{selection.q}</bdi></p>}
        {intro && localized(intro.intro, locale) && <p>{localized(intro.intro, locale)}</p>}
      </div>
      {intro && intro.image && <Image src={intro.image.url} alt={localized(intro.image.alt, locale)} width={520} height={220} unoptimized />}
    </header>
    <nav className="catalog-directories" aria-label={ui.catalog[locale]}>
      <Link href={pathFor(locale, '/categories') + listingQuery(selection)}>{ui.categories[locale]}</Link>
      <Link href={pathFor(locale, '/brands') + listingQuery(selection)}>{ui.brands[locale]}</Link>
    </nav>
    {links.length > 0 && <nav className="category-strip" aria-label={ui.category[locale]}>{links.map(item =>
      <Link key={item.code} href={pathFor(locale, '/categories/' + item.code) + categoryQuery(selection, item.code)}>{localized(item.label, locale)}</Link>)}</nav>}
    <div className="catalog-layout">
      <FiltersPanel key={JSON.stringify(selection)} locale={locale} action={pathFor(locale, route)} products={products}
        facets={facets} selection={selection} locked={locked} results={results.length} />
      <div className="catalog-content">
        {!results.length ? <div className="empty-state"><p>{ui.empty[locale]}</p>
          <Link className="button secondary" href={pathFor(locale, route)}>{ui.clear[locale]}</Link></div> :
          <div className="product-grid">{results.map(({ product, variant, optionCount }) =>
            <ProductCard key={product.id} product={product} variant={variant} optionCount={optionCount} locale={locale} brand={brandNames[product.brand ?? '']} />)}</div>}
      </div>
    </div>
    <CompareTray locale={locale} catalog={compareChoices(products, locale)} />
  </div>
}
