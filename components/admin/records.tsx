'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState } from 'react'
import { categories } from '@/config/catalog'
import { money } from '@/lib/catalog/copy'
import { wellness } from '@/lib/catalog/rules'
import type { CatalogContext, ProductStatus, Role, Variant } from '@/lib/catalog/types'
import { IconAction, StoreIcon } from '@/components/store/icons'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { Button } from '@/components/shared/button'
import { CatalogCsv } from './catalog-csv'
import type { TaxonomyRecord } from '@/lib/catalog/types'
import type { Saved } from './catalog'
import { localized } from '@/lib/catalog/rules'
import { AdminConfirmAction, AdminRowActions, AdminRowLink, AdminTableFilter, AdminTableSearch, type AdminFilterValues } from './table-ui'
import { useAdminCopy, useAdminLocale, useAdminText } from './navigation'
import { Pagination } from './pagination'
import { request } from './shared'
import { translateAdminError } from './copy'
import { NumberField } from './fields'
import { CatalogActions, CatalogDetails, CatalogDialog, useCatalogText } from './catalog-actions'
import type { VariantHistory } from '@/server/modules/catalog/service'

export function AdminRecords({ area, items, tree, role, context, history }: {
  area: 'products' | 'inventory' | 'verification'; items: Saved[]; tree: TaxonomyRecord[]; role: Role; context?: CatalogContext; history: VariantHistory
}) {
  const { records: copy, routes, orders: { clear } } = useAdminCopy()
  const locale = useAdminLocale()
  const t = useCatalogText()
  const tr = useAdminText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<AdminFilterValues>({})
  const [page, setPage] = useState(1)
  const [choosingProduct, setChoosingProduct] = useState(false)
  const pageSize = 25
  const search = query.trim().toLocaleLowerCase()
  const productTemplates = Object.entries(context?.categories ?? categories)
    .flatMap(([category, definition]) => Object.entries(definition.types).map(([type, title]) => ({ category, department: definition.department, type, title })))
  const stateOf = (product: Saved['product']): ProductStatus => product.status ?? (product.active ? 'active' : 'draft')
  const states = { active: copy.published, draft: copy.draft, inactive: locale === 'ar' ? 'غير نشط' : 'Inactive', archived: locale === 'ar' ? 'مؤرشف' : 'Archived' }
  const available = (product: Saved['product']) => product.variants.some(variant => variant.active && (variant.stock == null || variant.stock > 0))
  const hasFilters = Object.values(filters).some(group => group.length > 0)
  const visible = items.filter(({ product }) => {
    if (area === 'verification' && !wellness(product, context)) return false
    if (filters.category?.length && !filters.category.includes(product.category)) return false
    if (filters.status?.length && !filters.status.includes(stateOf(product))) return false
    if (filters.availability?.length && !filters.availability.includes(available(product) ? 'available' : 'unavailable')) return false
    return !search || [product.title.en, product.title.ar, product.slug, ...product.variants.flatMap(variant => [variant.label?.en ?? '', variant.label?.ar ?? '', `${variant.pack?.amount ?? ''} ${variant.pack?.unit ?? ''}`])]
      .some(value => value.toLocaleLowerCase().includes(search))
  })
  const variants = visible.flatMap(({ product, version }) =>
    product.variants.filter(variant => !search || [product.title.en, product.title.ar, product.slug, variant.label?.en ?? '', variant.label?.ar ?? '', `${variant.pack?.amount ?? ''} ${variant.pack?.unit ?? ''}`]
      .some(value => value.toLocaleLowerCase().includes(search))).map(variant => ({ product, variant, version })))
  const records = area === 'inventory' ? variants : visible
  const pageCount = Math.max(1, Math.ceil(records.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pagedRecords = records.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const pagedVariants = area === 'inventory' ? pagedRecords as typeof variants : []
  const pagedProducts = area === 'inventory' ? [] : pagedRecords as typeof visible
  const editPath = (slug: string) => '/admin/products/' + encodeURIComponent(slug)
  const title = area === 'inventory' ? copy.inventoryTitle : area === 'verification' ? copy.verificationTitle : copy.productsTitle
  const productName = (product: Saved['product']) => localized(product.title, locale) || product.slug
  const categoryName = (code: string) => localized(tree.find(item => item.kind === 'category' && item.code === code)?.label ?? categories[code]?.label, locale) || code
  function changed(message: string) {
    notify(message)
    router.refresh()
  }
  function relations(product: Saved['product'], variant?: Variant) {
    const rows = variant ? [variant] : product.variants
    const orders = rows.reduce((count, row) => count + (history[row.id]?.orders ?? 0), 0)
    const approvals = rows.reduce((count, row) => count + (history[row.id]?.approvals ?? 0) + Number(Boolean(row.vitaminCReview)), 0)
    return t('Order references', 'ارتباطات الطلبات') + ' (' + orders + ') · ' + t('Verification records', 'سجلات التحقق') + ' (' + approvals + ')'
  }
  return <div className="stack">
    {area === 'inventory' && <div className="admin-page-heading"><div><h1>{routes.inventory}</h1><p>{routes.inventoryDescription}</p></div>
      <IconAction icon="add" label={t('Create variant', 'إنشاء متغير')}
      text={t('Create', 'إنشاء')} variant="primary" tooltip={false} onClick={() => setChoosingProduct(true)} /></div>}
    {choosingProduct && <CatalogDialog title={t('Choose a product', 'اختر منتجًا')} onClose={() => setChoosingProduct(false)}>
      <ul>{items.filter(({ product }) => !product.demoFixture && product.status !== 'archived').map(({ product }) => <li key={product.id}>
        <Link href={editPath(product.slug) + '?from=inventory#variant-create'}>{productName(product)}</Link>
      </li>)}</ul>
      <Link href="/admin/products/create/new?from=inventory">{t('Create a product', 'إنشاء منتج')}</Link>
    </CatalogDialog>}
    {area === 'products' && <CatalogCsv />}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={area === 'inventory' ? copy.searchInventory : copy.searchProducts} placeholder={copy.searchPlaceholder}
        value={query} onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      {area === 'products' && <AdminTableFilter label={tr('Filter')} applyLabel={tr('Apply')} values={filters}
        groups={[
          { key: 'category', label: copy.category, options: [...new Set(items.map(({ product }) => product.category))]
            .map(value => ({ value, label: categoryName(value) })).sort((a, b) => a.label.localeCompare(b.label, locale)) },
          { key: 'availability', label: tr('Availability'), options: [
            { value: 'available', label: tr('In stock') }, { value: 'unavailable', label: tr('Out of stock') }] },
          { key: 'status', label: copy.publicationStatus, options: Object.entries(states).map(([value, label]) => ({ value, label })) },
        ]} onChange={value => { setFilters(value); setPage(1) }} />}
      {(query || hasFilters) && <Button variant="secondary" onClick={() => {
        setQuery('')
        setFilters({})
        setPage(1)
      }}>{clear}</Button>}
      <span className="admin-table-count">{new Intl.NumberFormat(locale).format(records.length)} {title}</span>
    </div>
    {(area === 'inventory' ? variants.length === 0 : visible.length === 0) ? <p className="panel" role="status">
      {search || hasFilters ? copy.noMatches : area === 'inventory' ? copy.noVariants : area === 'verification' ? copy.noWellness : copy.noProducts}
    </p> : <div className="panel scroll admin-table" tabIndex={0} role="region" aria-label={title}>
      <table>
        <caption>{title}</caption>
        {area === 'inventory' ? <>
          <thead><tr><th scope="col">{tr('Option')}</th><th scope="col">{copy.product}</th><th scope="col">{copy.price}</th><th scope="col">{copy.stock}</th><th scope="col">{copy.state}</th><th scope="col">{tr('More')}</th></tr></thead>
          <tbody>{pagedVariants.map(({ product, variant, version }) => <tr key={variant.id}>
            <th scope="row"><bdi>{localized(variant.label, locale) || (variant.pack ? `${variant.pack.amount} ${variant.pack.unit}` : tr('Default option'))}</bdi></th>
            <td>{productName(product)}</td><td>{!product.demoFixture
              ? <InventoryEditor key={version} slug={product.slug} variant={variant} version={version} display={money(variant.price, locale)} />
              : money(variant.price, locale)}</td>
            <td>{variant.stock ?? copy.unlimited}</td><td><span className={'admin-chip ' + (variant.active ? 'admin-chip-active' : '')}>{states[variant.status ?? (variant.active ? 'active' : 'inactive')]}</span></td>
            <td><CatalogActions kind="variant" name={localized(variant.label, locale) || (variant.pack ? `${variant.pack.amount} ${variant.pack.unit}` : tr('Default option'))}
              edit={editPath(product.slug) + '?from=inventory&variant=' + encodeURIComponent(variant.id)} related={relations(product, variant)}
              remove={role === 'owner' && !product.demoFixture ? async () => {
                await request('/products/' + encodeURIComponent(product.slug) + '/variants/' + variant.id, 'DELETE', { version })
              } : undefined} onDeleted={() => changed(t('Deleted.', 'تم الحذف.'))}
              extra={role === 'owner' && !product.demoFixture && variant.status !== 'archived' && <AdminConfirmAction
                icon="archive" label={t('Archive', 'أرشفة')} title={t('Archive variant?', 'هل تريد أرشفة المتغير؟')}
                description={<>{t('This option is removed from sale. Order and verification records are retained.', 'سيُزال هذا الخيار من البيع وتبقى الطلبات وسجلات التحقق.')}</>}
                dir={locale === 'ar' ? 'rtl' : 'ltr'} confirmLabel={t('Archive variant', 'أرشفة المتغير')} cancelLabel={t('Cancel', 'إلغاء')}
                errorMessage={error => error instanceof Error ? translateAdminError(locale, error.message) : t('Archiving failed.', 'تعذّرت الأرشفة.')}
                onConfirm={async () => {
                  await request('/products/' + encodeURIComponent(product.slug) + '/variants/' + variant.id, 'PATCH', { version, variant: { active: false, status: 'archived' } })
                  changed(t('Archived.', 'تمت الأرشفة.'))
                }} />}
              details={<CatalogDetails fields={[[copy.product, productName(product)], [tr('Option'), localized(variant.label, locale) || (variant.pack ? `${variant.pack.amount} ${variant.pack.unit}` : tr('Default option'))],
                [copy.price, money(variant.price, locale)], [copy.stock, variant.stock ?? copy.unlimited],
                [copy.state, states[variant.status ?? (variant.active ? 'active' : 'inactive')]], [t('History', 'السجل'), relations(product, variant)]]} />} /></td>
          </tr>)}</tbody>
        </> : <>
          <thead><tr><th scope="col">{copy.product}</th><th scope="col">{copy.category}</th><th scope="col">{copy.variants}</th>
            {area === 'products' && <th scope="col">{tr('Availability')}</th>}<th scope="col">{copy.status}</th><th scope="col">{tr('More')}</th></tr></thead>
          <tbody>{pagedProducts.map(({ product, version }) => <tr key={product.id}>
            <th scope="row"><span className="admin-record-name"><StoreIcon name="shopping-bag" />{productName(product)}</span></th>
            <td>{categoryName(product.category)}</td>
            <td>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(product.variants.length)} {copy.saved}</td>
            {area === 'products' && <td><span className={'admin-chip ' + (available(product) ? 'admin-chip-active' : 'admin-chip-danger')}>
              {tr(available(product) ? 'In stock' : 'Out of stock')}</span></td>}
            <td><span className={'admin-chip ' + (product.active ? 'admin-chip-active' : '')}>{states[stateOf(product)]}</span>
              {product.demoFixture && <><br /><small>{copy.developmentFixture}</small></>}</td>
            <td>{area === 'verification' ? <AdminRowActions label={tr('More actions')}>
              <AdminRowLink icon="search" href={'/admin/verification/' + encodeURIComponent(product.slug)}
                label={copy.review + ' ' + productName(product)} text={copy.reviewSkus} />
            </AdminRowActions> : <CatalogActions kind="product" name={productName(product)} edit={editPath(product.slug)}
              related={relations(product)} remove={role === 'owner' && !product.demoFixture ? async () => {
                await request('/products/' + encodeURIComponent(product.slug), 'DELETE')
              } : undefined} onDeleted={() => changed(t('Deleted.', 'تم الحذف.'))}
              details={<CatalogDetails fields={[[copy.category, categoryName(product.category)], [t('Slug', 'الرابط المختصر'), product.slug],
                [t('Description', 'الوصف'), localized(product.description, locale)], [copy.variants, product.variants.length],
                [copy.status, states[stateOf(product)]], [t('History', 'السجل'), relations(product)]]} />}
              extra={role === 'owner' && !product.demoFixture && product.status !== 'archived' && <AdminConfirmAction
                icon="archive" label={t('Archive', 'أرشفة')} title={t('Archive product?', 'هل تريد أرشفة المنتج؟')}
                description={<><bdi>{productName(product)}</bdi><br />{t('The product leaves the storefront. Orders and verification records are retained.', 'سيُزال المنتج من المتجر مع الاحتفاظ بالطلبات وسجلات التحقق.')}</>}
                dir={locale === 'ar' ? 'rtl' : 'ltr'} confirmLabel={t('Archive product', 'أرشفة المنتج')} cancelLabel={t('Cancel', 'إلغاء')}
                errorMessage={error => error instanceof Error ? translateAdminError(locale, error.message) : t('Archiving failed.', 'تعذّرت الأرشفة.')}
                onConfirm={async () => {
                  await request('/products', 'PUT', { version, product: { ...product, active: false, status: 'archived' } })
                  changed(t('Archived.', 'تمت الأرشفة.'))
                }} />} />}</td>
          </tr>)}</tbody>
        </>}
      </table>
    </div>}
    {area === 'products' && <details className="panel admin-templates">
      <summary>{copy.templates}</summary>
      <div className="cards">{productTemplates.map(item => {
        const existing = items.find(({ product }) => product.slug === item.type && product.category === item.category && product.type === item.type)
        return <article className="panel stack" key={item.category + ':' + item.type}>
          <small>{localized(tree.find(row => row.kind === 'department' && row.code === item.department)?.label, locale)} · {categoryName(item.category)}</small>
          <h3>{localized(item.title, locale)}</h3>
          <IconAction icon={existing ? 'edit' : 'add'} href={existing ? editPath(existing.product.slug) : '/admin/products/create/new?template=' + encodeURIComponent(item.category + ':' + item.type)}
            label={existing ? copy.editExisting : copy.startTemplate} text={existing ? copy.editExisting : copy.startTemplate}
            tooltip={false} variant="quiet" />
        </article>
      })}</div>
    </details>}
    {records.length > 0 && <Pagination page={currentPage} pageCount={pageCount} previous={copy.previous} next={copy.next}
      label={copy.pages} onPageChange={setPage} />}
  </div>
}
function InventoryEditor({ slug, variant, version, display }: { slug: string; variant: Variant; version: number; display: string }) {
  const locale = useAdminLocale()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [price, setPrice] = useState<number | undefined>(variant.price)
  const [compareAt, setCompareAt] = useState<number | undefined>(variant.compareAt)
  const [stock, setStock] = useState<number | null | undefined>(variant.stock)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const t = (english: string, arabic: string) => locale === 'ar' ? arabic : english
  return <>
    <Button type="button" variant="secondary" className="admin-inventory-edit-flag"
      aria-label={t('Edit price and stock', 'تعديل السعر والمخزون')} title={t('Tap to edit price and stock', 'اضغط لتعديل السعر والمخزون')}
      onClick={() => { setError(''); setOpen(true) }}>
      <span>{display}</span><StoreIcon name="edit" />
    </Button>
    {open && <CatalogDialog title={t('Edit price and stock', 'تعديل السعر والمخزون')} onClose={() => { if (!busy) setOpen(false) }}>
      <form className="stack admin-inventory-editor-form" onSubmit={async event => {
        event.preventDefault()
        if (stock === undefined || price === undefined || busy) return
        setBusy(true)
        setError('')
        try {
          await request('/products/' + encodeURIComponent(slug) + '/variants/' + variant.id, 'PATCH', { version, variant: { price, stock, compareAt: compareAt ?? null } })
          setOpen(false)
          notify(t('Price and stock saved.', 'تم حفظ السعر والمخزون.'))
          router.refresh()
        } catch (error) {
          setError(error instanceof Error ? translateAdminError(locale, error.message) : t('Request failed.', 'تعذر تنفيذ الطلب.'))
        } finally { setBusy(false) }
      }}>
        <NumberField required label={t('Price (EGP)', 'السعر (ج.م)')} value={price} onChange={setPrice} />
        <NumberField label={t('Compare-at price (EGP)', 'السعر قبل الخصم (ج.م)')} value={compareAt} onChange={setCompareAt} />
        {stock !== null && <NumberField required label={t('Stock', 'المخزون')} value={stock} onChange={setStock} />}
        <label className="inline"><input type="checkbox" checked={stock === null} onChange={event => setStock(event.target.checked ? null : 0)} />
          {t('Unlimited stock', 'مخزون غير محدود')}</label>
        {error && <p role="alert" className="error">{error}</p>}
        <div className="row admin-inventory-editor-actions">
          <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
          <Button type="submit" loading={busy} disabled={price === undefined || stock === undefined}>{t('Save', 'حفظ')}</Button>
        </div>
      </form>
    </CatalogDialog>}
  </>
}
