import Image from 'next/image'
import Link from 'next/link'
import { categories } from '@/config/catalog'
import { pathFor, ui } from '@/lib/catalog/copy'
import { activeCatalogTaxonomy, categoryQuery, listingQuery, type Query, filterValues } from '@/lib/catalog/listing'
import { localized } from '@/lib/catalog/rules'
import type { Locale } from '@/lib/catalog/types'
import { listPublicBrands, taxonomy } from '@/server/modules/catalog/service'
import { EmptyState } from './empty-state'

export async function CatalogDirectory({ locale, kind, query }: { locale: Locale; kind: 'categories' | 'brands'; query: Query }) {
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
    {kind === 'categories' ? <CategoryGroups locale={locale} selection={selection} /> : <BrandGrid locale={locale} selection={selection} />}
  </div>
}

type DirectoryProps = { locale: Locale; selection: ReturnType<typeof filterValues> }

async function CategoryGroups({ locale, selection }: DirectoryProps) {
  const { departments, categories: activeCategories } = activeCatalogTaxonomy(await taxonomy())
  return <div className="stack">
    {departments.map(department => {
      const children = activeCategories.filter(category => categories[category.code].department === department.code)
      return children.length > 0 && <section className="directory-section stack" aria-labelledby={'directory-' + department.code} key={department.code}>
        <h2 id={'directory-' + department.code}>{localized(department.label, locale)}</h2>
        <ul>{children.map(category => <li key={category.code}>
          <Link href={pathFor(locale, '/categories/' + category.code) + categoryQuery(selection, category.code)}>
            {localized(category.label, locale)}
          </Link>
        </li>)}</ul>
      </section>
    })}
    {!activeCategories.length && <EmptyState variant="informational" icon="filter" title={ui.empty[locale]}
      action={<Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>} />}
  </div>
}

async function BrandGrid({ locale, selection }: DirectoryProps) {
  const brands = await listPublicBrands()
  const filters = listingQuery({ ...selection, brand: undefined })
  if (!brands.length) return <EmptyState variant="informational" icon="tag"
    title={locale === 'ar' ? 'لا توجد علامات تجارية متاحة حاليًا.' : 'No brands are currently available.'}
    action={<Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>} />
  return <div className="directory-section">
    <ul>{brands.map(brand => <li key={brand.slug}>
      <Link href={pathFor(locale, '/brands/' + brand.slug) + filters}>
        {brand.logo && <Image src={brand.logo} alt="" width={32} height={32} unoptimized />}
        {localized(brand.name, locale)}
      </Link>
    </li>)}</ul>
  </div>
}
