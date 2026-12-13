'use client'

import { Fragment, useId, useState } from 'react'
import { useRouter } from 'next/navigation'
import { categories } from '@/config/catalog'
import { money } from '@/lib/catalog/copy'
import { attributeValueLabel, localized } from '@/lib/catalog/rules'
import type { CatalogContext, Product, Role, TaxonomyRecord, Variant, Verification } from '@/lib/catalog/types'
import { IconAction, StoreIcon } from '@/components/store/icons'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { Button } from '@/components/shared/button'
import { AdminTableFilter, AdminTableSearch, type AdminFilterValues } from './table-ui'
import { useAdminCopy, useAdminLocale, useAdminText } from './navigation'
import { Pagination } from './pagination'
import { request } from './shared'
import { translateAdminError } from './copy'
import { NumberField } from './fields'
import { CatalogActions, CatalogDetails, CatalogDialog, useCatalogText } from './catalog-actions'
import type { VariantHistory, VerificationSummary } from '@/server/modules/catalog/service'

const lowStockThreshold = 5
const pageSize = 25
const stockState = (stock: number | null) => stock === null ? 'in' : stock === 0 ? 'out' : stock <= lowStockThreshold ? 'low' : 'in'
const productState = (product: Pick<Product, 'status' | 'active'>) => product.status ?? (product.active ? 'active' : 'draft')
const reviewStates: Verification['status'][] = ['pending', 'approved', 'rejected']
type RecordVariant = Pick<Variant, 'id' | 'sku' | 'label' | 'pack' | 'options' | 'price' | 'compareAt' | 'stock' | 'active' | 'status'> & {
  hasVitaminReview: boolean
}
type RecordProduct = Pick<Product, 'id' | 'slug' | 'title' | 'description' | 'category' | 'images' | 'active' | 'status' | 'demoFixture'> & {
  variants: RecordVariant[]
}
export type CatalogListItem = { product: RecordProduct; version: number }

function productStock(product: RecordProduct) {
  const variants = product.variants.filter(variant => variant.status !== 'archived')
  if (variants.some(variant => variant.stock === null)) return null
  return variants.reduce((total, variant) => total + (variant.stock ?? 0), 0)
}

export function AdminRecords({ area, items, tree, role, context, history, verification }: {
  area: 'products' | 'verification'; items: CatalogListItem[]; tree: TaxonomyRecord[]; role: Role;
  context: CatalogContext; history: VariantHistory; verification: VerificationSummary
}) {
  const { records: copy, orders: { clear } } = useAdminCopy()
  const locale = useAdminLocale()
  const t = useCatalogText()
  const tr = useAdminText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<AdminFilterValues>({})
  const [page, setPage] = useState(1)
  const [expanded, setExpanded] = useState<string>()
  const review = area === 'verification'
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const search = query.trim().toLocaleLowerCase()
  const states = { active: copy.published, draft: copy.draft, inactive: t('Inactive', 'غير نشط'), archived: t('Archived', 'مؤرشف') }
  const stockLabels = { in: tr('In stock'), low: t('Low stock', 'مخزون منخفض'), out: tr('Out of stock') }
  const reviewLabels = { pending: t('Pending', 'قيد المراجعة'), approved: t('Approved', 'معتمد'), rejected: t('Rejected', 'مرفوض') }
  const categoryName = (code: string) => localized(tree.find(item => item.kind === 'category' && item.code === code)?.label ?? categories[code]?.label, locale) || code
  const productName = (product: RecordProduct) => localized(product.title, locale) || product.slug
  const editPath = (product: RecordProduct) => '/admin/products/' + encodeURIComponent(product.slug)
  const variantOptions = (variant: RecordVariant, lang = locale) => {
    const options = Object.entries(variant.options ?? {}).map(([code, value]) => localized(attributeValueLabel(value, context.attributes[code]), lang))
    const label = localized(variant.label, lang)
    const pack = variant.pack && variant.pack.amount + ' ' + variant.pack.unit
    return [...new Set([label, pack, ...options].filter(Boolean))].join(' · ') || tr('Default option')
  }
  const variantReview = (variant: RecordVariant) => {
    const record = verification[variant.id]
    return record?.current ? 'approved' : record?.status === 'rejected' ? 'rejected' : 'pending'
  }
  const reviewOf = (product: RecordProduct) => {
    const variants = product.variants.filter(variant => variant.status !== 'archived')
    const approved = variants.filter(variant => variantReview(variant) === 'approved').length
    const rejected = variants.filter(variant => variantReview(variant) === 'rejected').length
    return { total: variants.length, approved, status: !variants.length || approved + rejected < variants.length
      ? 'pending' as const : rejected ? 'rejected' as const : 'approved' as const }
  }
  const allowed = (group: string, value: string) => !filters[group]?.length || filters[group].includes(value)
  const visible = items.filter(({ product }) => allowed('category', product.category) &&
    (review ? allowed('review', reviewOf(product).status) : allowed('status', productState(product)) &&
      allowed('stock', stockState(productStock(product)))) &&
    (!search || [product.title.en, product.title.ar, product.slug, ...product.variants.flatMap(variant =>
      [variantOptions(variant, 'en'), variantOptions(variant, 'ar'), variant.sku ?? ''])]
      .some(value => value.toLocaleLowerCase().includes(search))))
  const hasFilters = Object.values(filters).some(group => group.length > 0)
  const pageCount = Math.max(1, Math.ceil(visible.length / pageSize))
  const currentPage = Math.min(page, pageCount)
  const pageItems = visible.slice((currentPage - 1) * pageSize, currentPage * pageSize)
  const title = review ? copy.verificationTitle : copy.productsTitle
  const statusLabel = review ? t('Verification status', 'حالة التحقق') : copy.status
  const reviewTotals = review ? items.map(({ product }) => reviewOf(product)) : []
  const needsReview = reviewTotals.filter(row => row.total === 0 || row.approved < row.total)

  function stockBadge(value: number | null) {
    const state = stockState(value)
    return <span className={'admin-chip admin-chip--stock-' + state}>{stockLabels[state]}</span>
  }

  function variantTable(product: RecordProduct, version?: number) {
    if (!product.variants.length) return <p>{copy.noVariants}</p>
    return <div className="admin-variant-table" role="region" tabIndex={0} aria-label={copy.variants}>
      <table><caption className="visually-hidden">{copy.variants}</caption><thead><tr>
        <th scope="col">{tr('Option')}</th><th scope="col">{copy.price}</th><th scope="col">{copy.stock}</th><th scope="col">{tr('Availability')}</th>
      </tr></thead><tbody>{product.variants.map(variant => <tr key={variant.id}>
        <th scope="row"><bdi>{variantOptions(variant)}</bdi>{variant.sku && <small><bdi>{variant.sku}</bdi></small>}</th>
        <td>{version !== undefined && !product.demoFixture
          ? <InventoryEditor key={version} slug={product.slug} variant={variant} version={version} display={money(variant.price, locale)} />
          : money(variant.price, locale)}</td>
        <td>{variant.stock === null ? copy.unlimited : number.format(variant.stock ?? 0)}</td>
        <td><div className="admin-stock-summary">{stockBadge(variant.stock)}
          {!variant.active && <small>{states[variant.status ?? 'inactive']}</small>}</div></td>
      </tr>)}</tbody></table>
    </div>
  }

  return <div className="stack">
    {review && <section className="panel admin-verification-overview" aria-label={title}>
      <div><StoreIcon name="check" /><p>{t('Each SKU requires its own current approval before it can be sold.', 'يتطلب كل رمز SKU موافقة سارية خاصة به قبل إتاحته للبيع.')}</p></div>
      <dl>
        <div><dt>{t('Products requiring review', 'المنتجات التي تحتاج إلى مراجعة')}</dt><dd>{number.format(needsReview.length)}</dd></div>
        <div><dt>{t('Variants requiring review', 'المتغيرات التي تحتاج إلى مراجعة')}</dt><dd>{number.format(needsReview.reduce((sum, row) => sum + row.total - row.approved, 0))}</dd></div>
      </dl>
    </section>}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={copy.searchProducts} placeholder={t('Product name, option, or SKU', 'اسم المنتج أو الخيار أو رمز SKU')}
        value={query} onChange={value => { setQuery(value); setPage(1) }} />
      <AdminTableFilter label={tr('Filter')} applyLabel={tr('Apply')} values={filters}
        groups={[
          { key: 'category', label: copy.category, options: [...new Set(items.map(({ product }) => product.category))]
            .map(value => ({ value, label: categoryName(value) })).sort((a, b) => a.label.localeCompare(b.label, locale)) },
          ...review ? [{ key: 'review', label: t('Verification status', 'حالة التحقق'), options: reviewStates.map(value => ({ value, label: reviewLabels[value] })) }]
            : [{ key: 'status', label: copy.publicationStatus, options: (['active', 'draft', 'inactive'] as const).map(value => ({ value, label: states[value] })) },
              { key: 'stock', label: copy.stock, options: (['low', 'out'] as const).map(value => ({ value, label: stockLabels[value] })) }],
        ]} clearLabel={review ? undefined : t('All products', 'كل المنتجات')}
        onChange={value => { setFilters(value); setPage(1) }} />
      {(query || hasFilters) && <Button variant="secondary" onClick={() => { setQuery(''); setFilters({}); setPage(1) }}>{clear}</Button>}
      <span className="admin-table-count" role="status">{number.format(visible.length)} {t('products', 'منتجات')}</span>
    </div>
    {!visible.length ? <p className="panel admin-empty-list" role="status">
      {search || hasFilters ? copy.noMatches : review ? copy.noWellness : copy.noProducts}
    </p> : <div className="panel scroll admin-table admin-product-table" tabIndex={0} role="region" aria-label={title}>
      <table role="table"><caption>{title}</caption><thead role="rowgroup"><tr role="row">
        {[copy.product, copy.category, copy.variants, ...(!review ? [copy.price, copy.stock] : []), statusLabel, review ? copy.review : tr('More')]
          .map(label => <th key={label} role="columnheader" scope="col">{label}</th>)}
      </tr></thead><tbody role="rowgroup">{pageItems.map(({ product, version }) => {
        const state = productState(product)
        const stock = productStock(product)
        const prices = product.variants.map(variant => variant.price)
        const min = Math.min(...prices)
        const max = Math.max(...prices)
        const isExpanded = expanded === product.id
        const name = productName(product)
        const category = categoryName(product.category)
        const reviewData = reviewOf(product)
        const image = product.images[0]
        const counts = product.variants.reduce((result, variant) => ({
          orders: result.orders + (history[variant.id]?.orders ?? 0),
          approvals: result.approvals + (history[variant.id]?.approvals ?? 0) + Number(variant.hasVitaminReview),
        }), { orders: 0, approvals: 0 })
        const publication = <span className={'admin-chip ' + (state === 'active' ? 'admin-chip-active' : '')}>{states[state]}</span>
        return <Fragment key={product.id}><tr role="row" className="admin-product-row">
          <th role="rowheader" scope="row"><span className="admin-record-name"><StoreIcon name={review ? 'check' : 'shopping-bag'} /><bdi>{name}</bdi></span></th>
          <td role="cell" data-label={copy.category}>{category}</td>
          <td role="cell" data-label={copy.variants}>{review ? <span>{number.format(reviewData.approved)} / {number.format(reviewData.total)} {reviewLabels.approved}</span> :
            <button type="button" className="admin-variant-toggle" aria-expanded={isExpanded} disabled={!prices.length}
              aria-controls={isExpanded ? 'variants-' + product.id : undefined} onClick={() => setExpanded(isExpanded ? undefined : product.id)}>
              {number.format(prices.length)} <StoreIcon name="chevron-down" /></button>}</td>
          {!review && <><td role="cell" data-label={copy.price}><bdi className="admin-price-range">{!prices.length ? '—' : min === max ? money(min, locale) : money(min, locale) + ' – ' + money(max, locale)}</bdi></td>
            <td role="cell" data-label={copy.stock}><div className="admin-stock-summary">{stockBadge(stock)}<small>{stock === null ? copy.unlimited : number.format(stock)}</small></div></td></>}
          <td role="cell" data-label={statusLabel}>{review ? <span className={'admin-chip admin-chip--review-' + reviewData.status}>{reviewLabels[reviewData.status]}</span> : publication}
            {product.demoFixture && <small className="admin-table-note">{copy.developmentFixture}</small>}</td>
          <td role="cell" className="admin-product-actions">{review ? <IconAction icon="eye" href={'/admin/verification/' + encodeURIComponent(product.slug)}
            label={copy.review + ' · ' + name} text={copy.review} tooltip={false} /> :
            <CatalogActions kind="product" name={name} edit={editPath(product)} editLabel={t('Edit product', 'تعديل المنتج')}
              remove={role === 'owner' && !product.demoFixture ? async () => { await request('/products/' + encodeURIComponent(product.slug), 'DELETE') } : undefined}
              onDeleted={() => { notify(t('Deleted.', 'تم الحذف.')); router.refresh() }}
              details={<>
                <div className="admin-product-preview">
                  {image && /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={image.url} alt={localized(image.alt, locale)} width={112} height={112} />}
                  <div>{publication}<p>{category} · {number.format(product.variants.length)} {copy.variants}</p></div>
                </div>
                <section><h3>{t('Product information', 'معلومات المنتج')}</h3><CatalogDetails fields={[
                  [t('Slug', 'الرابط المختصر'), <bdi key="slug">{product.slug}</bdi>], [t('Description', 'الوصف'), localized(product.description, locale)],
                ]} /></section>
                <section><h3>{copy.variants}</h3>{variantTable(product)}</section>
                <section><h3>{t('History & references', 'السجل والارتباطات')}</h3><CatalogDetails fields={[
                  [t('Order references', 'ارتباطات الطلبات'), number.format(counts.orders)],
                  [t('Verification records', 'سجلات التحقق'), number.format(counts.approvals)],
                ]} /></section>
              </>} />}</td>
        </tr>{!review && isExpanded && <tr role="row" className="admin-expanded-row" id={'variants-' + product.id}><td role="cell" colSpan={7}>
          {variantTable(product, version)}</td></tr>}</Fragment>
      })}</tbody></table>
    </div>}
    {!!visible.length && <Pagination page={currentPage} pageCount={pageCount} previous={copy.previous} next={copy.next}
      label={copy.pages} onPageChange={setPage} />}
  </div>
}

function InventoryEditor({ slug, variant, version, display }: { slug: string; variant: RecordVariant; version: number; display: string }) {
  const locale = useAdminLocale()
  const router = useRouter()
  const notify = useStoreActionToast()
  const formId = useId()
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
      onClick={() => { setPrice(variant.price); setCompareAt(variant.compareAt); setStock(variant.stock); setError(''); setOpen(true) }}>
      <span>{display}</span><StoreIcon name="edit" />
    </Button>
    {open && <CatalogDialog title={t('Edit price and stock', 'تعديل السعر والمخزون')} onClose={() => setOpen(false)} busy={busy}
      dirty={price !== variant.price || compareAt !== variant.compareAt || stock !== variant.stock}
      footer={dismiss => <>
        <Button variant="secondary" disabled={busy} onClick={dismiss}>{t('Cancel', 'إلغاء')}</Button>
        <Button type="submit" form={formId} loading={busy} disabled={price === undefined || stock === undefined}>{t('Save', 'حفظ')}</Button>
      </>}>
      <form id={formId} className="stack admin-inventory-editor-form" onSubmit={async event => {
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
      </form>
    </CatalogDialog>}
  </>
}
