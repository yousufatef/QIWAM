'use client'

import { useRef, useState, type MouseEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { categories } from '@/config/catalog'
import { compareCatalog } from '@/lib/catalog/discovery'
import { comparisonHref, type CompareChoice } from '@/lib/catalog/compare-selection'
import { normalizeSearch, searchQueryLimit } from '@/lib/catalog/search-query'
import { measure, money, pathFor, ui, variantLabel } from '@/lib/catalog/copy'
import { inStock, localized, sale, servingSize, servings } from '@/lib/catalog/rules'
import type { Locale, PublicProduct, Variant } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { IconAction, StoreIcon } from './icons'
import { CatalogEmptyState } from './catalog-empty-state'
import { QuickAdd } from './bag'
import { CompareThumbnail } from './compare-thumbnail'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'
import { useStoreActionToast, useTransientSuccess } from './action-feedback'
import { saveCompareSelection } from './compare-controls'

type ProductChoice = { product: PublicProduct; variant: Variant; brandName?: string }
type ComparisonRow = { label: string; left: string; right: string; winner?: 'a' | 'b' | 'tie' | null }
type ComparisonGroup = { title: string; rows: ComparisonRow[] }

const copy = {
  en: {
    count: 'products selected', clear: 'Clear all', remove: 'Remove product', swap: 'Swap products',
    add: 'Add product', addFirst: 'Add first product', addAnother: 'Add another product',
    view: 'View product details', pickerTitle: 'Add a product to compare', closePicker: 'Close product picker',
    searchPlaceholder: 'Search products by name or brand...', inStockShort: 'In stock', outOfStock: 'Out of stock',
    emptyTitle: 'Your comparison is empty', emptyBody: 'Add up to two products to compare their details side by side.',
    scrollHint: 'Swipe or scroll sideways to see both products.',
    added: 'Product added to comparison.', removed: 'Product removed from comparison.',
    cleared: 'Comparison cleared.', swapped: 'Product positions swapped.',
    error: 'Could not update comparison. Try again.', differences: 'Differences only',
    noDifferences: 'No differences in the available details.', limited: 'Products from different categories show only basic shared details.',
    productInfo: 'Product information', packaging: 'Packaging & size', pricing: 'Cost per serving',
    availability: 'Availability', facts: 'Label facts', attributes: 'Product attributes',
    each: 'each', preview: 'Preview only', viewWinner: 'Higher-ranked option',
  },
  ar: {
    count: 'منتجات مختارة', clear: 'مسح الكل', remove: 'إزالة المنتج', swap: 'تبديل مواضع المنتجات',
    add: 'إضافة منتج', addFirst: 'إضافة المنتج الأول', addAnother: 'إضافة منتج آخر',
    view: 'عرض تفاصيل المنتج', pickerTitle: 'أضف منتجًا للمقارنة', closePicker: 'أغلق نافذة اختيار المنتج',
    emptyTitle: 'قائمة المقارنة فارغة', emptyBody: 'أضف منتجين كحد أقصى لمقارنة التفاصيل جنبًا إلى جنب.',
    scrollHint: 'اسحب أو مرّر أفقيًا لرؤية المنتجين.',
    added: 'تمت إضافة المنتج إلى المقارنة.', removed: 'تمت إزالة المنتج من المقارنة.',
    cleared: 'تم مسح المقارنة.', swapped: 'تم تبديل مواضع المنتجات.',
    error: 'تعذّر تحديث المقارنة. حاول مرة أخرى.', differences: 'عرض الاختلافات فقط',
    noDifferences: 'لا توجد اختلافات في التفاصيل المتاحة.', limited: 'تُظهر المنتجات من فئات مختلفة التفاصيل الأساسية المشتركة فقط.',
    productInfo: 'معلومات المنتج', packaging: 'العبوة والحجم', pricing: 'التكلفة لكل حصة',
    availability: 'التوفر', facts: 'بيانات الملصق', attributes: 'خصائص المنتج',
    each: 'للوحدة', preview: 'للمعاينة فقط', viewWinner: 'الخيار الأعلى تقييمًا',
  },
}

function compareUrl(locale: Locale, products: ProductChoice[], differences: boolean) {
  if (!products.length) return pathFor(locale, '/compare')
  const query = new URLSearchParams({
    a: products[0].product.slug,
    aSku: products[0].variant.sku,
  })
  if (products[1]) {
    query.set('b', products[1].product.slug)
    query.set('bSku', products[1].variant.sku)
  }
  if (differences) query.set('diff', '1')
  return pathFor(locale, '/compare') + '?' + query.toString()
}

function comparisonGroups(products: ProductChoice[], locale: Locale): { limited: boolean; groups: ComparisonGroup[] } {
  if (products.length !== 2) return { limited: false, groups: [] }
  const [a, b] = products
  const result = compareCatalog(a.product, b.product, locale, a.variant.sku, b.variant.sku)
  if (!result) return { limited: false, groups: [] }
  const dash = '—'
  const groups: ComparisonGroup[] = []
  const information: ComparisonRow[] = [
    { label: ui.brand[locale], left: a.brandName || dash, right: b.brandName || dash },
    { label: ui.category[locale], left: localized(a.product.categoryLabel ?? categories[a.product.category]?.label, locale) || dash,
      right: localized(b.product.categoryLabel ?? categories[b.product.category]?.label, locale) || dash },
  ]
  const typeA = a.product.typeLabel ?? categories[a.product.category]?.types[a.product.type]
  const typeB = b.product.typeLabel ?? categories[b.product.category]?.types[b.product.type]
  if (typeA || typeB) information.push({ label: ui.type[locale], left: localized(typeA, locale) || dash, right: localized(typeB, locale) || dash })
  groups.push({ title: copy[locale].productInfo, rows: information })

  const packaging: ComparisonRow[] = [
    { label: ui.pack[locale], left: measure(result.left.pack, locale), right: measure(result.right.pack, locale) },
  ]
  if (!result.limited) {
    const sizeA = servingSize(a.product, result.left)
    const sizeB = servingSize(b.product, result.right)
    if (sizeA || sizeB) packaging.push({
      label: ui.servingSize[locale], left: localized(sizeA, locale) || dash, right: localized(sizeB, locale) || dash,
    })
    const servingsA = servings(a.product, result.left)
    const servingsB = servings(b.product, result.right)
    if (servingsA !== undefined || servingsB !== undefined) packaging.push({
      label: ui.servings[locale], left: servingsA === undefined ? dash : String(servingsA),
      right: servingsB === undefined ? dash : String(servingsB),
    })
  }
  groups.push({ title: copy[locale].packaging, rows: packaging })

  groups.push({ title: copy[locale].availability, rows: [{
    label: ui.availability[locale],
    left: ui[inStock(result.left) ? 'inStock' : 'soldOut'][locale],
    right: ui[inStock(result.right) ? 'inStock' : 'soldOut'][locale],
  }] })

  if (result.ppA !== undefined || result.ppB !== undefined) groups.push({
    title: copy[locale].pricing,
    rows: [{ label: ui.perServing[locale], left: result.ppA === undefined ? dash : money(result.ppA, locale),
      right: result.ppB === undefined ? dash : money(result.ppB, locale), winner: result.servingWinner }],
  })
  if (result.rows.length) groups.push({
    title: copy[locale].facts,
    rows: result.rows.map(row => ({ label: row.label, left: row.a ? measure(row.a, locale) : dash,
      right: row.b ? measure(row.b, locale) : dash, winner: row.winner })),
  })
  if (result.properties.length) groups.push({
    title: copy[locale].attributes,
    rows: result.properties.map(row => ({ label: row.label, left: row.aValue || dash, right: row.bValue || dash })),
  })
  return { limited: result.limited, groups }
}

function ComparisonProduct({ choice, locale, brandName, removing, onRemove, onVariant }: {
  choice: ProductChoice; locale: Locale; brandName: string; removing: boolean
  onRemove: (slug: string) => void; onVariant: (slug: string, sku: string) => void
}) {
  const t = copy[locale]
  const { product, variant } = choice
  const title = localized(product.title, locale)
  const available = inStock(variant)
  const image = variant.images[0] ?? product.images[0]
  const href = pathFor(locale, '/products/' + product.slug) + '?v=' + encodeURIComponent(variant.sku)
  return <article className="compare-product-card">
    <div className="compare-product-media">
      <CompareThumbnail size="large" src={image?.url} />
      <IconAction icon="close" label={t.remove + ' · ' + title} tooltip={t.remove} variant="quiet"
        className="compare-product-remove" loading={removing} disabled={removing} onClick={() => onRemove(product.slug)} />
    </div>
    <div className="compare-product-copy">
      {brandName && <small className="compare-product-brand">{brandName}</small>}
      <h2><Link href={href}>{title}</Link></h2>
      {product.variants.length > 1 && <label className="compare-variant">
        <span>{ui.variant[locale]}</span>
        <select value={variant.sku} aria-label={ui.variant[locale] + ' · ' + title}
          onChange={event => onVariant(product.slug, event.target.value)}>
          {product.variants.map(option => <option value={option.sku} key={option.id}>{variantLabel(option, locale)}</option>)}
        </select>
      </label>}
      <div className="row compare-product-price">
        <strong>{money(variant.price, locale)}</strong>
        {sale(variant) && <del>{money(variant.compareAt, locale)}</del>}
      </div>
      {product.previewOnly ? <small>{t.preview}</small> :
        <small className={available ? 'product-availability product-availability--available' : 'product-availability product-availability--unavailable'}>
          {ui[available ? 'inStock' : 'soldOut'][locale]}
          {available && <span className="product-availability-dot" aria-hidden="true" />}
        </small>}
    </div>
    <div className="compare-product-actions">
      {available ? <QuickAdd locale={locale} variantId={variant.id} price={variant.price} productTitle={title}
        buttonText={locale === 'en' ? 'Add to cart' : ui.addToBag[locale]} /> :
        <Button type="button" className="compare-out-of-stock" disabled>{locale === 'en' ? 'Add to cart' : ui.addToBag[locale]}</Button>}
      <IconAction icon="external-link" label={t.view + ' · ' + title} tooltip={t.view} href={href} />
    </div>
  </article>
}

function AddProductCard({ locale, index, loading, onClick, suggestions, onSelect }: {
  locale: Locale; index: number; loading: boolean; onClick: (event: MouseEvent<HTMLButtonElement>) => void
  suggestions: CompareChoice[]; onSelect: (choice: CompareChoice) => void
}) {
  return <div className="compare-add-card">
    <Button type="button" variant="secondary" loading={loading} disabled={loading} onClick={onClick}>
      <StoreIcon name="add" />{copy[locale].add}
    </Button>
    {!!suggestions.length && <div className="compare-quick-suggestions">
      {suggestions.map(choice => <button key={choice.slug} type="button" onClick={() => onSelect(choice)}>
        <CompareThumbnail src={choice.thumbnail} /><span>{choice.title}</span><strong>{money(choice.price, locale)}</strong>
      </button>)}
    </div>}
  </div>
}

export function ComparisonExperience({ locale, initialProducts, choices, initialDifferences }: {
  locale: Locale; initialProducts: ProductChoice[]; choices: CompareChoice[]; initialDifferences: boolean
}) {
  const router = useRouter()
  const notify = useStoreActionToast()
  const t = copy[locale]
  const [products, setProducts] = useState(initialProducts)
  const productsRef = useRef(initialProducts)
  const [differences, setDifferences] = useState(initialDifferences)
  const [removing, setRemoving] = useState<Set<string>>(new Set())
  const removingRef = useRef(new Set<string>())
  const [clearing, setClearing] = useState(false)
  const clearingRef = useRef(false)
  const [swapping, setSwapping] = useState(false)
  const swappingRef = useRef(false)
  const { success: swapSuccess, showSuccess: showSwapSuccess } = useTransientSuccess()
  const [pickerQuery, setPickerQuery] = useState('')
  const [pickerSlot, setPickerSlot] = useState(0)
  const [addingSlot, setAddingSlot] = useState<number>()
  const [addingSlug, setAddingSlug] = useState<string>()
  const picker = useRef<HTMLDialogElement>(null)
  const pickerTrigger = useRef<HTMLButtonElement>(null)
  const search = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  function updateProducts(next: ProductChoice[]) {
    productsRef.current = next
    setProducts(next)
  }

  function removeProduct(slug: string) {
    if (removingRef.current.has(slug) || clearingRef.current) return
    const current = productsRef.current
    if (!current.some(item => item.product.slug === slug)) return
    removingRef.current.add(slug)
    setRemoving(new Set(removingRef.current))
    requestAnimationFrame(() => {
      const next = productsRef.current.filter(item => item.product.slug !== slug)
      if (!saveCompareSelection(next.map(item => item.product.slug))) {
        removingRef.current.delete(slug)
        setRemoving(new Set(removingRef.current))
        notify(t.error, 'error')
        return
      }
      updateProducts(next)
      heading.current?.focus({ preventScroll: true })
      removingRef.current.delete(slug)
      setRemoving(new Set(removingRef.current))
      router.replace(compareUrl(locale, next, differences), { scroll: false })
      notify(t.removed)
    })
  }

  function clearAll() {
    if (clearingRef.current || removingRef.current.size || !productsRef.current.length) return
    clearingRef.current = true
    setClearing(true)
    requestAnimationFrame(() => {
      if (!saveCompareSelection([])) {
        clearingRef.current = false
        setClearing(false)
        notify(t.error, 'error')
        return
      }
      updateProducts([])
      heading.current?.focus({ preventScroll: true })
      router.replace(compareUrl(locale, [], false), { scroll: false })
      clearingRef.current = false
      setClearing(false)
      notify(t.cleared)
    })
  }

  function swapProducts() {
    if (swappingRef.current || removingRef.current.size || productsRef.current.length !== 2) return
    swappingRef.current = true
    setSwapping(true)
    requestAnimationFrame(() => {
      const next = [...productsRef.current].reverse()
      if (!saveCompareSelection(next.map(item => item.product.slug))) {
        swappingRef.current = false
        setSwapping(false)
        notify(t.error, 'error')
        return
      }
      updateProducts(next)
      router.replace(compareUrl(locale, next, differences), { scroll: false })
      swappingRef.current = false
      setSwapping(false)
      showSwapSuccess()
      notify(t.swapped)
    })
  }

  function changeVariant(slug: string, sku: string) {
    const next = productsRef.current.map(item => {
      if (item.product.slug !== slug) return item
      const variant = item.product.variants.find(option => option.sku === sku)
      return variant ? { ...item, variant } : item
    })
    if (next.every((item, index) => item.variant.sku === productsRef.current[index].variant.sku)) return
    updateProducts(next)
    router.replace(compareUrl(locale, next, differences), { scroll: false })
  }

  function openPicker(event: MouseEvent<HTMLButtonElement>, slot: number) {
    pickerTrigger.current = event.currentTarget
    setPickerSlot(slot)
    setPickerQuery('')
    showAnimatedDialog(picker.current)
    requestAnimationFrame(() => search.current?.focus())
  }

  function closePicker() {
    void closeAnimatedDialog(picker.current)
  }

  function addProduct(choice: CompareChoice) {
    if (addingSlug || productsRef.current.length >= 2) return
    const nextSlugs = [...productsRef.current.map(item => item.product.slug), choice.slug]
    if (!saveCompareSelection(nextSlugs)) {
      notify(t.error, 'error')
      return
    }
    setAddingSlot(pickerSlot)
    setAddingSlug(choice.slug)
    const first = productsRef.current[0]
    const href = comparisonHref(locale, first ? [first.product.slug, choice.slug] : [choice.slug], {
      aSku: first?.variant.sku ?? choice.sku,
      ...(first ? { bSku: choice.sku } : {}),
    })
    router.push(differences ? href + '&diff=1' : href, { scroll: false })
    notify(t.added)
  }

  function changeDifferences() {
    const next = !differences
    setDifferences(next)
    router.replace(compareUrl(locale, productsRef.current, next), { scroll: false })
  }

  const comparison = comparisonGroups(products, locale)
  const filteredGroups = comparison.groups.map(group => ({
    ...group,
    rows: group.rows.filter(row => !differences || row.left !== row.right),
  })).filter(group => group.rows.length)
  const visibleRowCount = filteredGroups.reduce((sum, group) => sum + group.rows.length, 0)
  const availableChoices = choices.filter(choice => !products.some(item => item.product.slug === choice.slug) &&
    normalizeSearch(choice.title).includes(normalizeSearch(pickerQuery).trim()))
  const pageTitle = ui.compare[locale]
  const suggestions = products.length === 1 ? choices.filter(choice => choice.category === products[0].product.category && choice.slug !== products[0].product.slug).slice(0, 3) : []

  return <div className="comparison-page">
    <header className="comparison-page-header">
      <div><Link className="catalog-parent" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>
        <h1 ref={heading} tabIndex={-1}>{pageTitle}</h1>
      </div>
      <div className="comparison-toolbar">
        {products.length === 2 && <Button type="button" variant="secondary" className="comparison-swap"
          loading={swapping} disabled={swapping || swapSuccess} onClick={swapProducts}><StoreIcon name="swap" />{t.swap}</Button>}
        {products.length > 0 && <Button type="button" variant="secondary" loading={clearing}
          disabled={clearing || removing.size > 0} onClick={clearAll}><StoreIcon name="trash-2" />{t.clear}</Button>}
        {products.length === 2 && <button type="button" className="comparison-differences" role="switch"
          aria-checked={differences} onClick={changeDifferences}><span aria-hidden="true" />{t.differences}</button>}
      </div>
    </header>

    {comparison.limited && <p className="comparison-limited" role="status">{t.limited}</p>}
    {products.length === 0 ? <section className="comparison-start" aria-labelledby="comparison-empty-title">
      <h2 id="comparison-empty-title" className="visually-hidden">{t.emptyTitle}</h2>
      {[0, 1].map(index => <button type="button" className="comparison-start-slot" key={index}
        aria-busy={addingSlot === index && !!addingSlug || undefined} onClick={event => openPicker(event, index)}>
        {addingSlot === index && addingSlug ? <Spinner label={t.add} showLabel={false} /> : <StoreIcon name="add" />}
        <strong>{t.add}</strong></button>)}
    </section> : <section className="comparison-scroll" role="region" aria-label={pageTitle}>
      <div className="comparison-product-grid">
        <div className="comparison-label-space" aria-hidden="true" />
        {[0, 1].map(index => {
          const item = products[index]
          return item ? <ComparisonProduct key={item.product.slug} choice={item} locale={locale}
            brandName={item.brandName ?? ''} removing={removing.has(item.product.slug)}
            onRemove={removeProduct} onVariant={changeVariant} /> :
            <AddProductCard key={'add-slot-' + index} locale={locale} index={index} loading={addingSlot === index && !!addingSlug}
              onClick={event => openPicker(event, index)} suggestions={suggestions} onSelect={choice => {
                setPickerSlot(index)
                addProduct(choice)
              }} />
        })}
      </div>

      {products.length === 2 && <>
        <div className="comparison-table-scroll" role="region" aria-label={pageTitle + ' details'} tabIndex={0}>
        <table className="compare-table comparison-details">
          <caption className="visually-hidden">{pageTitle}</caption>
          <colgroup><col className="comparison-label-column" /><col /><col /></colgroup>
          <tbody>
            {filteredGroups.flatMap(group => [
              <tr className="comparison-group-heading" key={'group-' + group.title}>
                <th scope="colgroup" colSpan={3}>{group.title}</th>
              </tr>,
              ...group.rows.map((row, index) => {
                const different = row.left !== row.right
                const winnerText = row.winner ? <span className="visually-hidden"> {t.viewWinner}</span> : null
                return <tr key={group.title + row.label + index}>
                  <th scope="row">{row.label}</th>
                  <td className={[different ? 'comparison-value--different' : '', row.winner === 'a' ? 'comparison-value--winner' : ''].filter(Boolean).join(' ')}>
                    <bdi>{row.left}</bdi>{row.winner === 'a' && winnerText}
                  </td>
                  <td className={[different ? 'comparison-value--different' : '', row.winner === 'b' ? 'comparison-value--winner' : ''].filter(Boolean).join(' ')}>
                    <bdi>{row.right}</bdi>{row.winner === 'b' && winnerText}
                  </td>
                </tr>
              }),
            ])}
          </tbody>
        </table>
        </div>
        {differences && visibleRowCount === 0 && <p className="comparison-no-differences" role="status">{t.noDifferences}</p>}
      </>}
    </section>}

    <dialog ref={picker} className="compare-picker comparison-add-dialog" aria-label={t.pickerTitle}
      onClose={() => {
        if (pickerTrigger.current?.isConnected) pickerTrigger.current.focus({ preventScroll: true })
      }}
      onClick={event => { if (event.target === event.currentTarget) closePicker() }}>
      <div className="stack compare-picker-body">
        <div className="section-heading"><h2>{t.pickerTitle}</h2>
          <IconAction icon="close" label={t.closePicker} onClick={closePicker} /></div>
        <input ref={search} type="search" dir="auto" aria-label={ui.search[locale]} placeholder={ui.search[locale]}
          maxLength={searchQueryLimit} value={pickerQuery} onChange={event => setPickerQuery(event.target.value)} />
        {!choices.length ? <CatalogEmptyState locale={locale} variant="section-empty" /> :
          !availableChoices.length ? pickerQuery
            ? <CatalogEmptyState locale={locale} variant="search-empty" query={pickerQuery} onClearSearch={() => {
              setPickerQuery('')
              search.current?.focus()
            }} />
            : <CatalogEmptyState locale={locale} variant="section-empty" /> :
              <ul className="comparison-picker-results">
                {availableChoices.map(choice => <li key={choice.slug}>
                  <button type="button" disabled={!!addingSlug} aria-busy={addingSlug === choice.slug || undefined}
                    onClick={() => addProduct(choice)}>
                  <CompareThumbnail src={choice.thumbnail} />
                  <span className="comparison-picker-copy"><strong>{choice.title}</strong><small>{localized(choice.categoryLabel ?? categories[choice.category]?.label, locale)}</small></span>
                  <span className="comparison-picker-meta"><strong>{money(choice.price, locale)}</strong><small className={'comparison-stock' + (choice.available ? ' is-available' : '')}>{ui[choice.available ? 'inStock' : 'soldOut'][locale]}</small></span>
                  {addingSlug === choice.slug && <Spinner label={t.add} showLabel={false} />}
                  </button>
                </li>)}
              </ul>}
      </div>
    </dialog>
  </div>
}
