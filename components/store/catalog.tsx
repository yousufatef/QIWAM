import Image from 'next/image'
import Link from 'next/link'
import { categories, goals } from '@/config/catalog'
import { pathFor, sorts, ui } from '@/lib/catalog/copy'
import { filterCatalog, type Filters } from '@/lib/catalog/discovery'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listBrands, storefrontCatalog, taxonomy } from '@/server/modules/catalog/service'
import { CompareTray } from './compare-controls'
import { FiltersPanel, type Facet, type Facets } from './filters'
import { ProductCard } from './product-card'

export type Query = Record<string, string | string[] | undefined>
export const first = (value: Query[string]) => Array.isArray(value) ? value[0] : value

function filterValues(query: Query): Filters {
  const sort = first(query.sort)
  const skin = query.skinType
  return {
    q: first(query.q)?.slice(0, 120),
    department: first(query.department), category: first(query.category), goal: first(query.goal), brand: first(query.brand),
    type: first(query.type), flavor: first(query.flavor), price: first(query.price),
    skinType: Array.isArray(skin) ? skin.filter(Boolean) : skin?.split(',').filter(Boolean),
    available: first(query.available) === 'true', sale: first(query.sale) === 'true',
    sort: sort && Object.hasOwn(sorts, sort) ? sort as Filters['sort'] : undefined,
  }
}

export async function Catalog({ locale, query, section, slug }: { locale: Locale; query: Query; section?: string; slug?: string }) {
  const [products, brands, tree] = await Promise.all([storefrontCatalog(), listBrands(), taxonomy()])
  const group: Record<string, Facet> = { departments: 'department', categories: 'category', brands: 'brand', goals: 'goal' }
  const mode = section ? group[section] : undefined
  const locked: Partial<Filters> = mode && slug ? { [mode]: slug } : section === 'offers' ? { sale: true } : {}
  const selection = { ...filterValues(query), ...locked }
  if (selection.category && selection.department && categories[selection.category]?.department !== selection.department) {
    if (mode === 'category') selection.department = categories[selection.category]?.department
    else selection.category = undefined
  }
  const departments = tree.filter(item => item.active && item.kind === 'department')
  const activeCategories = tree.filter(item => item.active && item.kind === 'category' &&
    departments.some(department => department.code === categories[item.code]?.department))
  const brandNames = Object.fromEntries(brands.filter(brand => products.some(product => product.brand === brand.slug)).map(brand => [brand.slug, brand.name]))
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
  const links = activeCategories.filter(category => (mode === 'department' ? categories[category.code]?.department === slug :
    !section && products.some(product => product.category === category.code)))
  return <div className="catalog-page">
    <header className={intro ? 'catalog-heading catalog-heading--department' : 'catalog-heading'}>
      <div><Link href={pathFor(locale, '/products')} className="catalog-parent">{ui.catalog[locale]}</Link>
        <h1>{title}</h1>
        {selection.q && <p>{ui.search[locale]}: <bdi>{selection.q}</bdi></p>}
        {intro && localized(intro.intro, locale) && <p>{localized(intro.intro, locale)}</p>}
      </div>
      {intro && intro.image && <Image src={intro.image.url} alt={localized(intro.image.alt, locale)} width={520} height={220} unoptimized />}
    </header>
    {links.length > 0 && <nav className="category-strip" aria-label={ui.category[locale]}>{links.map(item =>
      <Link key={item.code} href={pathFor(locale, '/categories/' + item.code)}>{localized(item.label, locale)}</Link>)}</nav>}
    <div className="catalog-layout">
      <FiltersPanel key={JSON.stringify(selection)} locale={locale} action={pathFor(locale, route)} products={products}
        facets={facets} selection={selection} locked={locked} results={results.length} />
      <div className="catalog-content">
        {!results.length ? <div className="empty-state"><p>{ui.empty[locale]}</p>
          <Link className="button secondary" href={pathFor(locale, route)}>{ui.clear[locale]}</Link></div> :
          <div className="product-grid">{results.map(({ product, variant }) =>
            <ProductCard key={product.id} product={product} variant={variant} locale={locale} brand={brandNames[product.brand ?? '']} />)}</div>}
      </div>
    </div>
    <CompareTray locale={locale} catalog={Object.fromEntries(products.map(product => [product.slug, localized(product.title, locale)]))} />
  </div>
}
