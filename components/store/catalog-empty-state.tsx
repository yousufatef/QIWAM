import { useId } from 'react'
import Link from 'next/link'
import { catalogEmptyCopy, pathFor } from '@/lib/catalog/copy'
import type { CatalogEmptyVariant } from '@/lib/catalog/listing'
import type { Locale } from '@/lib/catalog/types'
import { StoreIcon } from './icons'

type Props =
  | { locale: Locale; variant: Extract<CatalogEmptyVariant, 'catalog-empty' | 'section-empty'> }
  | { locale: Locale; variant: 'filters-empty'; actionHref: string }
  | { locale: Locale; variant: 'search-empty'; query: string; actionHref?: string; onClearSearch?: () => void }

export function CatalogEmptyState(props: Props) {
  const titleId = useId()
  const { locale, variant } = props
  const copy = catalogEmptyCopy[locale]
  const icon = variant === 'filters-empty' ? 'filter' : variant === 'search-empty' ? 'search' : 'shopping-bag'
  const title = variant === 'search-empty'
    ? <>{copy.searchTitleBefore}<bdi dir="auto">{props.query}</bdi>{copy.searchTitleAfter}</>
    : copy[variant === 'catalog-empty' ? 'catalogTitle' : variant === 'section-empty' ? 'sectionTitle' : 'filtersTitle']
  const subtitle = copy[variant === 'catalog-empty' ? 'catalogSubtitle' :
    variant === 'section-empty' ? 'sectionSubtitle' : variant === 'filters-empty' ? 'filtersSubtitle' : 'searchSubtitle']

  return <section className="catalog-empty-state" role="status" aria-labelledby={titleId} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <span className="catalog-empty-state-icon"><StoreIcon name={icon} /></span>
    <div className="catalog-empty-state-copy">
      <h2 id={titleId}>{title}</h2>
      <p>{subtitle}</p>
    </div>
    {variant === 'section-empty' && <Link className="catalog-empty-state-action" href={pathFor(locale, '/categories')}>
      {copy.browseCategories}
    </Link>}
    {variant === 'filters-empty' && <Link className="catalog-empty-state-action" href={props.actionHref}>
      {copy.clearFilters}
    </Link>}
    {variant === 'search-empty' && props.onClearSearch && <button className="catalog-empty-state-action" type="button" onClick={props.onClearSearch}>
      {copy.clearSearch}
    </button>}
    {variant === 'search-empty' && !props.onClearSearch && props.actionHref && <Link className="catalog-empty-state-action" href={props.actionHref}>
      {copy.clearSearch}
    </Link>}
  </section>
}
