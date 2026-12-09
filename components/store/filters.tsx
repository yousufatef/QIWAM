'use client'

import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { attributes, categories, flavorLabels, productForms } from '@/config/catalog'
import { bands, sorts, ui } from '@/lib/catalog/copy'
import { filterCatalog, type Filters } from '@/lib/catalog/discovery'
import { listingQuery } from '@/lib/catalog/listing'
import { localized } from '@/lib/catalog/rules'
import type { Copy, Locale, PublicProduct } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { IconAction, StoreIcon } from './icons'

export type Facet = 'department' | 'category' | 'brand' | 'goal' | 'type' | 'form' | 'flavor' | 'price' | 'sort'
export type Facets = Partial<Record<Facet, Record<string, Copy>>>
const menus = {
  en: { filter: 'Filters', close: 'Close filters', view: 'View results', sort: 'Sort by', noForms: 'No product forms available' },
  ar: { filter: 'الفلاتر', close: 'أغلق الفلاتر', view: 'عرض النتائج', sort: 'ترتيب حسب', noForms: 'لا توجد أشكال منتجات متوفرة' },
}

function changed(filters: Filters, field: Facet, value: string) {
  if (field === 'sort') return { ...filters, sort: (value || undefined) as Filters['sort'] }
  const next = { ...filters, [field]: value || undefined }
  if (field === 'department') {
    if (next.category && categories[next.category]?.department !== next.department) next.category = undefined
    next.type = next.flavor = undefined
    next.skinType = undefined
  } else if (field === 'category') {
    next.type = next.flavor = undefined
    next.skinType = undefined
  }
  return next
}

export function FiltersPanel({ locale, action, products, facets, selection, locked, results }: {
  locale: Locale; action: string; products: PublicProduct[]; facets: Facets; selection: Filters;
  locked: Partial<Filters>; results: number;
}) {
  const [draft, setDraft] = useState(selection)
  const [opened, setOpened] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const router = useRouter()
  const t = menus[locale]
  const dept = draft.department ?? (draft.category ? categories[draft.category]?.department : undefined)
  const subset = products.filter(product => (!dept || product.department === dept) && (!draft.category || product.category === draft.category))
  const brandNames = facets.brand ?? {}
  const categoryOptions = Object.fromEntries(Object.entries(facets.category ?? {}).filter(([id]) => !dept || categories[id]?.department === dept))
  const types = Object.fromEntries(subset.map(product => [product.type, categories[product.category].types[product.type]]))
  const forms = Object.fromEntries(Object.entries(productForms).filter(([code]) =>
    draft.form === code || subset.some(product => !product.previewOnly && product.form === code)))
  const flavors = Object.fromEntries(Object.entries(flavorLabels).filter(([code]) => subset.some(product => product.variants.some(variant => variant.flavor === code))))
  const skinField = attributes.skinType
  const applicable = [
    ['department', ui.departments[locale], facets.department], ['category', ui.category[locale], categoryOptions],
    ['brand', ui.brand[locale], brandNames], ['goal', ui.goal[locale], facets.goal],
    ['form', ui.form[locale], forms],
    ...(dept === 'sports-supplements' ? [['type', ui.type[locale], types], ['flavor', ui.flavor[locale], flavors]] : []),
    ['price', ui.price[locale], bands],
  ] as [Facet, string, Record<string, Copy> | undefined][]
  const visible = filterCatalog(products, draft, brandNames).length

  function close() {
    dialog.current?.close()
    setOpened(false)
  }

  function apply() {
    close()
    router.push(action + listingQuery(draft, locked), { scroll: false })
  }
  function clear() {
    close()
    setDraft({ ...locked, q: selection.q })
    router.push(action + listingQuery({ q: selection.q }, locked), { scroll: false })
  }
  const fields = <>
    {applicable.filter(([key, , values]) => !Object.hasOwn(locked, key) && (key === 'form' || values && Object.keys(values).length > 0)).map(([key, title, values]) => {
      const disabled = !Object.keys(values ?? {}).length
      return <label key={key}>{title}
        <select name={key} value={draft[key] ?? ''} disabled={disabled} onChange={event => setDraft(current => changed(current, key, event.target.value))}>
          <option value="">{disabled ? t.noForms : ui.all[locale]}</option>
          {Object.entries(values ?? {}).map(([code, label]) => {
            const next = changed(draft, key, code)
            return <option key={code} value={code}>{localized(label, locale)} ({filterCatalog(products, next, brandNames).length})</option>
          })}
        </select>
      </label>
    })}
    {dept === 'skincare' && skinField.kind === 'multiple' && <fieldset className="filter-skin">
      <legend>{skinField.label[locale]}</legend>
      {Object.entries(skinField.choices).map(([code, label]) => <label className="inline" key={code}>
        <input type="checkbox" checked={draft.skinType?.includes(code) ?? false} onChange={event => {
          const checked = event.target.checked
          setDraft(current => ({ ...current, skinType: checked ? [...(current.skinType ?? []), code] : current.skinType?.filter(item => item !== code) }))
        }} />{label[locale]}
      </label>)}
    </fieldset>}
    <label className="inline"><input type="checkbox" checked={!!draft.available} onChange={event => setDraft({ ...draft, available: event.target.checked })} />{ui.inStock[locale]}</label>
    {locked.sale === undefined && <label className="inline"><input type="checkbox" checked={!!draft.sale} onChange={event => setDraft({ ...draft, sale: event.target.checked })} />{ui.offers[locale]}</label>}
  </>
  return <>
    <div className="catalog-toolbar">
      <Button type="button" className="filter-open secondary" aria-haspopup="dialog" aria-controls="catalog-filter-dialog"
        aria-expanded={opened} onClick={() => {
          if (!dialog.current?.open) {
            dialog.current?.showModal()
            setOpened(true)
          }
        }}>
        <StoreIcon name="filter" />{t.filter}
      </Button>
      <span className="muted" role="status">{ui.results[locale]} · {results}</span>
      <label className="sort-control">{t.sort}
        <select value={selection.sort ?? 'featured'} onChange={event =>
          router.push(action + listingQuery(changed(selection, 'sort', event.target.value), locked), { scroll: false })}>
          {Object.entries(sorts).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
        </select>
      </label>
    </div>
    <dialog id="catalog-filter-dialog" className="responsive-sheet filter-dialog" aria-labelledby="filter-dialog-title" ref={dialog}
      onClose={() => setOpened(false)} onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close()
    }}>
      <div className="filter-sheet">
        <div className="section-heading filter-sheet-heading"><h2 id="filter-dialog-title">{t.filter}</h2>
          <IconAction icon="close" label={t.close} onClick={() => dialog.current?.close()} />
        </div>
        <div className="filter-fields">{fields}</div>
        <div className="filter-commands">
          <Button type="button" onClick={apply}>{t.view} ({visible})</Button>
          <Button type="button" className="secondary" onClick={clear}>{ui.clear[locale]}</Button>
        </div>
      </div>
    </dialog>
  </>
}
