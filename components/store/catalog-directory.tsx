import Image from 'next/image'
import Link from 'next/link'
import { pathFor, ui } from '@/lib/catalog/copy'
import { activeCatalogTaxonomy, categoryQuery, listingQuery, type Query, filterValues } from '@/lib/catalog/listing'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, taxonomy } from '@/server/modules/catalog/service'
import { CatalogEmptyState } from './catalog-empty-state'

export async function CatalogDirectory({ locale, kind, query }: { locale: Locale; kind: 'categories' | 'brands'; query: Query }) {
  const [brands, tree] = await Promise.all([
    kind === 'brands' ? listPublicBrands() : Promise.resolve([]),
    kind === 'categories' ? taxonomy() : Promise.resolve([]),
  ])
  const selection = filterValues(query)
  const title = ui[kind][locale]
  const other = kind === 'categories' ? 'brands' : 'categories'
  const filters = listingQuery(selection)
  return <div className="catalog-page">
    <header>
      <Link href={pathFor(locale, '/products') + filters} className="catalog-parent">{ui.catalog[locale]}</Link>
      <h1>{title}</h1>
      <Link href={pathFor(locale, '/' + other) + filters}>{ui[other][locale]}</Link>
    </header>
    {kind === 'categories'
      ? <CategoryGroups locale={locale} selection={selection} tree={tree} />
      : <BrandGrid locale={locale} selection={selection} brands={brands} />}
  </div>
}

type DirectoryProps = { locale: Locale; selection: ReturnType<typeof filterValues> }

function CategoryGroups({ locale, selection, tree }: DirectoryProps & { tree: Awaited<ReturnType<typeof taxonomy>> }) {
  const { departments, categories: activeCategories } = activeCatalogTaxonomy(tree)
  return <div className="stack">
    {departments.map(department => {
      const children = activeCategories.filter(category => category.department === department.code)
      return children.length > 0 && <section className="directory-section stack" aria-labelledby={'directory-' + department.code} key={department.code}>
        <h2 id={'directory-' + department.code}>{localized(department.label, locale)}</h2>
        <ul>{children.map(category => <li key={category.code}>
          <Link href={pathFor(locale, '/categories/' + (category.slug ?? category.code)) + categoryQuery(selection, category.code)}>
            {localized(category.label, locale)}
          </Link>
        </li>)}</ul>
      </section>
    })}
    {!activeCategories.length && <CatalogEmptyState locale={locale} variant="catalog-empty" />}
  </div>
}

function BrandGrid({ locale, selection, brands }: DirectoryProps & {
  brands: Awaited<ReturnType<typeof listPublicBrands>>
}) {
  const filters = listingQuery({ ...selection, brand: undefined })
  if (!brands.length) return <CatalogEmptyState locale={locale} variant="catalog-empty" />
  return <div className="directory-section">
    <ul>{brands.map(brand => <li key={brand.slug}>
      <Link href={pathFor(locale, '/brands/' + brand.publicSlug) + filters}>
        {brand.logo && <Image src={brand.logo} alt="" width={32} height={32} unoptimized />}
        {localized(brand.name, locale)}
      </Link>
    </li>)}</ul>
  </div>
}
