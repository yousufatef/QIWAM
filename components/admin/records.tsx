'use client'

import { useState } from 'react'
import { productTemplates } from '@/config/product-templates'
import { categories, departments } from '@/config/catalog'
import { money } from '@/lib/catalog/copy'
import { wellness } from '@/lib/catalog/rules'
import { IconAction } from '@/components/store/icons'
import { CatalogCsv } from './catalog-csv'
import type { TaxonomyRecord } from '@/lib/catalog/types'
import type { Saved } from './catalog'
import { localized } from '@/lib/catalog/rules'
import { useAdminCopy, useAdminLocale } from './navigation'
import { Pagination } from './pagination'

export function AdminRecords({ area, items, tree }: { area: 'products' | 'inventory' | 'verification'; items: Saved[]; tree: TaxonomyRecord[] }) {
  const copy = useAdminCopy().records
  const locale = useAdminLocale()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const pageSize = 25
  const search = query.trim().toLocaleLowerCase()
  const visible = items.filter(({ product }) => {
    if (area === 'verification' && !wellness(product)) return false
    if (status && product.active !== (status === 'published')) return false
    return !search || [product.title.en, product.title.ar, product.slug, ...product.variants.map(variant => variant.sku)]
      .some(value => value.toLocaleLowerCase().includes(search))
  })
  const variants = visible.flatMap(({ product }) =>
    product.variants.filter(variant => !search || [product.title.en, product.title.ar, product.slug, variant.sku]
      .some(value => value.toLocaleLowerCase().includes(search))).map(variant => ({ product, variant })))
  const records = area === 'inventory' ? variants : visible
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize))
  const pagedRecords = records.slice((page - 1) * pageSize, page * pageSize)
  const pagedVariants = area === 'inventory' ? pagedRecords as typeof variants : []
  const pagedProducts = area === 'inventory' ? [] : pagedRecords as typeof visible
  const editPath = (slug: string) => '/admin/products/' + encodeURIComponent(slug)
  const title = area === 'inventory' ? copy.inventoryTitle : area === 'verification' ? copy.verificationTitle : copy.productsTitle
  const productName = (product: Saved['product']) => localized(product.title, locale) || product.slug
  const categoryName = (code: string) => localized(tree.find(item => item.kind === 'category' && item.code === code)?.label ?? categories[code]?.label, locale) || code
  return <div className="stack">
    {area === 'products' && <CatalogCsv />}
    <div className="admin-list-controls">
      <label>{area === 'inventory' ? copy.searchInventory : copy.searchProducts}<input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1) }} placeholder={copy.searchPlaceholder} /></label>
      {area === 'products' && <label>{copy.publicationStatus}<select value={status} onChange={event => { setStatus(event.target.value); setPage(1) }}>
        <option value="">{copy.allStatuses}</option><option value="published">{copy.published}</option><option value="draft">{copy.draft}</option>
      </select></label>}
    </div>
    {(area === 'inventory' ? variants.length === 0 : visible.length === 0) ? <p className="panel" role="status">
      {search || status ? copy.noMatches : area === 'inventory' ? copy.noVariants : area === 'verification' ? copy.noWellness : copy.noProducts}
    </p> : <div className="panel scroll admin-table" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption>{title}</caption>
        {area === 'inventory' ? <>
          <thead><tr><th scope="col">{copy.sku}</th><th scope="col">{copy.product}</th><th scope="col">{copy.price}</th><th scope="col">{copy.stock}</th><th scope="col">{copy.state}</th></tr></thead>
          <tbody>{pagedVariants.map(({ product, variant }) => <tr key={variant.id}>
            <th scope="row"><IconAction icon="edit" href={editPath(product.slug) + '#' + variant.id}
              label={copy.editSku + ' ' + (variant.sku || copy.unassigned)} text={variant.sku || copy.unassigned} tooltip={false} variant="quiet" /></th>
            <td>{productName(product)}</td><td>{money(variant.price, locale)}</td>
            <td>{variant.stock ?? copy.unlimited}</td><td>{variant.active ? copy.published : copy.draft}</td>
          </tr>)}</tbody>
        </> : <>
          <thead><tr><th scope="col">{copy.product}</th><th scope="col">{copy.category}</th><th scope="col">{copy.variants}</th><th scope="col">{copy.status}</th><th scope="col">{copy.action}</th></tr></thead>
          <tbody>{pagedProducts.map(({ product }) => <tr key={product.id}>
            <th scope="row">{productName(product)}</th>
            <td>{categoryName(product.category)}</td>
            <td>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(product.variants.length)} {copy.saved}</td>
            <td><span className={'admin-chip ' + (product.active ? 'admin-chip-active' : '')}>{product.active ? copy.published : copy.draft}</span>
              {product.demoFixture && <><br /><small>{copy.developmentFixture}</small></>}</td>
            <td>{area === 'verification' ? <IconAction icon="search" href={'/admin/verification/' + encodeURIComponent(product.slug)}
              label={copy.review + ' ' + productName(product)} text={copy.reviewSkus} tooltip={false} variant="quiet" /> :
              <IconAction icon="edit" href={editPath(product.slug)} label={copy.edit + ' ' + productName(product)}
                text={copy.edit} tooltip={false} variant="quiet" />}</td>
          </tr>)}</tbody>
        </>}
      </table>
    </div>}
    {area === 'products' && <details className="panel admin-templates">
      <summary>{copy.templates}</summary>
      <div className="cards">{productTemplates.map(item => {
        const existing = items.find(({ product }) => product.slug === item.type && product.category === item.category && product.type === item.type)
        return <article className="panel stack" key={item.type}>
          <small>{departments[item.department][locale]} · {localized(categories[item.category].label, locale)}</small>
          <h3>{localized(item.title, locale)}</h3>
          <IconAction icon={existing ? 'edit' : 'add'} href={existing ? editPath(existing.product.slug) : '/admin/products/create/new?template=' + encodeURIComponent(item.type)}
            label={existing ? copy.editExisting : copy.startTemplate} text={existing ? copy.editExisting : copy.startTemplate}
            tooltip={false} variant="quiet" />
        </article>
      })}</div>
    </details>}
    {records.length > 0 && <Pagination page={page} pageCount={pageCount} previous={copy.previous} next={copy.next}
      label={copy.pages} onPageChange={setPage} />}
  </div>
}
