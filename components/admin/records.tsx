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

export function AdminRecords({ area, items, tree }: { area: 'products' | 'inventory' | 'verification'; items: Saved[]; tree: TaxonomyRecord[] }) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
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
  const editPath = (slug: string) => '/admin/products/' + encodeURIComponent(slug)
  const title = area === 'inventory' ? 'SKU inventory and prices' : area === 'verification' ? 'Products requiring verification' : 'Catalog products'
  return <div className="stack">
    {area === 'products' && <CatalogCsv />}
    <div className="admin-list-controls">
      <label>Search {area === 'inventory' ? 'inventory' : 'products'}<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Product name, slug, or SKU" /></label>
      {area === 'products' && <label>Publication status<select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option>
      </select></label>}
    </div>
    {(area === 'inventory' ? variants.length === 0 : visible.length === 0) ? <p className="panel" role="status">
      {search || status ? 'No records match these filters.' : area === 'inventory' ? 'No variants have been recorded yet.' : area === 'verification' ? 'No Health & Wellness products have been added yet.' : 'No products yet. Create a product or start from a template below.'}
    </p> : <div className="panel scroll admin-table" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption>{title}</caption>
        {area === 'inventory' ? <>
          <thead><tr><th scope="col">SKU</th><th scope="col">Product</th><th scope="col">Price</th><th scope="col">Stock</th><th scope="col">State</th></tr></thead>
          <tbody>{variants.map(({ product, variant }) => <tr key={variant.id}>
            <th scope="row"><IconAction icon="edit" href={editPath(product.slug) + '#' + variant.id}
              label={'Edit SKU ' + (variant.sku || 'unassigned')} text={variant.sku || 'Unassigned SKU'} tooltip={false} variant="quiet" /></th>
            <td>{product.title.en || product.slug}</td><td>{money(variant.price, 'en')}</td>
            <td>{variant.stock ?? 'Unlimited'}</td><td>{variant.active ? 'Active' : 'Inactive'}</td>
          </tr>)}</tbody>
        </> : <>
          <thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col">Variants</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
          <tbody>{visible.map(({ product }) => <tr key={product.id}>
            <th scope="row">{product.title.en || product.slug}</th>
            <td>{tree.find(item => item.kind === 'category' && item.code === product.category)?.label.en ?? categories[product.category]?.label.en ?? product.category}</td>
            <td>{product.variants.length} saved</td>
            <td><span className={'admin-chip ' + (product.active ? 'admin-chip-active' : '')}>{product.active ? 'Published' : 'Draft'}</span>
              {product.demoFixture && <><br /><small>Development fixture</small></>}</td>
            <td>{area === 'verification' ? <IconAction icon="search" href={'/admin/verification/' + encodeURIComponent(product.slug)}
              label={'Review ' + (product.title.en || product.slug)} text="Review SKUs" tooltip={false} variant="quiet" /> :
              <IconAction icon="edit" href={editPath(product.slug)} label={'Edit ' + (product.title.en || product.slug)}
                text="Edit" tooltip={false} variant="quiet" />}</td>
          </tr>)}</tbody>
        </>}
      </table>
    </div>}
    {area === 'products' && <details className="panel admin-templates">
      <summary>Product templates (optional starting points)</summary>
      <div className="cards">{productTemplates.map(item => {
        const existing = items.find(({ product }) => product.slug === item.type && product.category === item.category && product.type === item.type)
        return <article className="panel stack" key={item.type}>
          <small>{departments[item.department].en} · {categories[item.category].label.en}</small>
          <h3>{item.title.en}</h3>
          <IconAction icon={existing ? 'edit' : 'add'} href={existing ? editPath(existing.product.slug) : '/admin/products/create/new?template=' + encodeURIComponent(item.type)}
            label={existing ? 'Edit existing product' : 'Start from template'} text={existing ? 'Edit existing product' : 'Start from template'}
            tooltip={false} variant="quiet" />
        </article>
      })}</div>
    </details>}
  </div>
}
