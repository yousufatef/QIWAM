'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { attributes, categories as legacyCategories, flavorLabels, productForms } from '@/config/catalog'
import { bands, sorts, ui } from '@/lib/catalog/copy'
import { filterCatalog, type Filters } from '@/lib/catalog/discovery'
import { listingQuery } from '@/lib/catalog/listing'
import { localized } from '@/lib/catalog/rules'
import { normalizeSearch } from '@/lib/catalog/search-query'
import type { AttributeDefinition, Copy, Locale, PublicProduct } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { IconAction, StoreIcon } from './icons'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'

export type Facet = 'department' | 'category' | 'brand' | 'goal' | 'type' | 'form' | 'flavor' | 'price' | 'sort'
export type Facets = Partial<Record<Facet, Record<string, Copy>>>
const menus = {
  en: { filter: 'Filters', close: 'Close filters', view: 'Show products', sort: 'Sort by', remove: 'Remove filter', applied: 'Applied filters', find: 'Find an option', none: 'No matching options' },
  ar: { filter: 'تصفية', close: 'أغلق التصفية', view: 'عرض المنتجات', sort: 'ترتيب حسب', remove: 'إزالة الفلتر', applied: 'الفلاتر المطبّقة', find: 'ابحث في الخيارات', none: 'لا توجد خيارات مطابقة' },
}

function FilterFacet({ name, title, options, value, locale, expanded, onChange }: {
  name: Facet; title: string; options: Record<string, Copy>; value: string; locale: Locale;
  expanded: boolean; onChange: (value: string) => void;
}) {
  const [query, setQuery] = useState('')
  const choices = Object.entries(options)
  const term = normalizeSearch(query).trim()
  const matched = choices.filter(([code, label]) => code === value ||
    normalizeSearch(localized(label, locale)).includes(term))
  return <details className="filter-facet" data-facet={name} open={expanded}>
    <summary>
      <span>{title}{value && <small>{localized(options[value], locale) || value}</small>}</span>
      <StoreIcon name="chevron-down" />
    </summary>
    <div className="filter-facet-content">
      {choices.length > 8 && <input type="search" aria-label={menus[locale].find + ' · ' + title} placeholder={menus[locale].find}
        value={query} onChange={event => setQuery(event.target.value)} />}
      <div className="filter-options" role="group" aria-label={title}>
        <label><input type="radio" name={name} value="" checked={!value} onChange={() => onChange('')} />{ui.all[locale]}</label>
        {matched.map(([code, label]) => <label key={code}>
          <input type="radio" name={name} value={code} checked={value === code} onChange={() => onChange(code)} />
          {localized(label, locale)}
        </label>)}
        {!matched.length && <small role="status">{menus[locale].none}</small>}
      </div>
    </div>
  </details>
}

function changed(filters: Filters, field: Facet, value: string, categories: CategoryMap) {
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

type CategoryMap = Record<string, { department: string; types: Record<string, Copy> }>

export function FiltersPanel({ locale, action, products, facets, selection, locked, results, categories = legacyCategories, skinField = attributes.skinType }: {
  locale: Locale; action: string; products: PublicProduct[]; facets: Facets; selection: Filters;
  locked: Partial<Filters>; results: number; categories?: CategoryMap; skinField?: AttributeDefinition;
}) {
  const [draft, setDraft] = useState(selection)
  const [opened, setOpened] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const sortMenu = useRef<HTMLDetailsElement>(null)
  const router = useRouter()
  const t = menus[locale]
  const dept = draft.department ?? (draft.category ? categories[draft.category]?.department : undefined)
  const subset = products.filter(product => (!dept || product.department === dept) && (!draft.category || product.category === draft.category))
  const brandNames = facets.brand ?? {}
  const categoryOptions = Object.fromEntries(Object.entries(facets.category ?? {}).filter(([id]) => !dept || categories[id]?.department === dept))
  const types = Object.fromEntries(subset.flatMap(product => {
    const label = product.typeLabel ?? categories[product.category]?.types[product.type]
    return label ? [[product.type, label]] : []
  }))
  const forms = Object.fromEntries(Object.entries(productForms).filter(([code]) =>
    draft.form === code || subset.some(product => !product.previewOnly && product.form === code)))
  const flavors = Object.fromEntries(subset.flatMap(product => product.variants.flatMap(variant => {
    const legacy = variant.flavor
    if (legacy) return [[legacy, variant.flavorLabel ?? flavorLabels[legacy]] as const]
    const option = variant.options?.flavor
    const codes = Array.isArray(option) ? option : typeof option === 'string' ? [option] : []
    return codes.map(code => [code, product.attributeDefinitions?.flavor?.choices?.[code] ?? { en: code, ar: code }] as const)
  })))
  const applicable = [
    ['department', ui.departments[locale], facets.department], ['category', ui.category[locale], categoryOptions],
    ['brand', ui.brand[locale], brandNames], ['goal', ui.goal[locale], facets.goal],
    ['form', ui.form[locale], forms],
    ...(Object.keys(types).length > 1 || dept === 'sports-supplements' || draft.type ? [['type', ui.type[locale], types]] : []),
    ...(Object.keys(flavors).length ? [['flavor', ui.flavor[locale], flavors]] : []),
    ['price', ui.price[locale], bands],
  ] as [Facet, string, Record<string, Copy> | undefined][]
  const formatCount = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const applied = applicable.flatMap(([key, title, values]) => {
    const value = selection[key]
    return value && !Object.hasOwn(locked, key) ? [{
      key, label: localized(values?.[value], locale) || title, next: changed(selection, key, '', categories),
    }] : []
  })
  const selectedSkin = skinField?.kind === 'multiple' ? selection.skinType?.map(code => ({
    key: code, label: localized(skinField.choices?.[code], locale) || code,
    next: { ...selection, skinType: selection.skinType?.filter(value => value !== code) },
  })) ?? [] : []
  const active = [...applied, ...selectedSkin,
    ...(selection.available ? [{ key: 'available', label: ui.inStock[locale], next: { ...selection, available: false } }] : []),
    ...(selection.sale && !locked.sale ? [{ key: 'sale', label: ui.offers[locale], next: { ...selection, sale: false } }] : []),
  ]
  const hasChanges = listingQuery(draft, locked) !== listingQuery(selection, locked)
  const visible = hasChanges ? filterCatalog(products, draft, brandNames).length : results
  const selectedSort = selection.sort ?? 'featured'

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 60rem)')
    const closeOnDesktop = () => { if (desktop.matches) void closeAnimatedDialog(dialog.current) }
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])
  useEffect(() => {
    const menu = sortMenu.current
    if (!menu) return
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [])

  function apply(next: Filters) {
    void closeAnimatedDialog(dialog.current)
    setDraft(next)
    router.push(action + listingQuery(next, locked), { scroll: false })
  }
  function clear() {
    setDraft({ ...locked, q: selection.q, sort: selection.sort })
  }
  function dismiss() {
    setDraft(selection)
    void closeAnimatedDialog(dialog.current)
  }
  const fields = <>
    <div className="filter-availability">
      <label className="inline"><input type="checkbox" checked={!!draft.available} onChange={event => setDraft({ ...draft, available: event.target.checked })} />{ui.inStock[locale]}</label>
      {locked.sale === undefined && <label className="inline"><input type="checkbox" checked={!!draft.sale} onChange={event => setDraft({ ...draft, sale: event.target.checked })} />{ui.offers[locale]}</label>}
    </div>
    {applicable.map(([key, title, values]) => !Object.hasOwn(locked, key) && values && Object.keys(values).length > 0 &&
      <FilterFacet key={key} name={key} title={title} options={values} locale={locale} value={draft[key] ?? ''}
        expanded={key === 'price' || Boolean(selection[key])}
        onChange={value => setDraft(current => changed(current, key, value, categories))} />)}
    {dept === 'skincare' && skinField?.kind === 'multiple' && <fieldset className="filter-skin">
      <legend>{skinField.label[locale]}</legend>
      {Object.entries(skinField.choices ?? {}).map(([code, label]) => <label className="inline" key={code}>
        <input type="checkbox" checked={draft.skinType?.includes(code) ?? false} onChange={event => {
          const checked = event.target.checked
          setDraft(current => ({ ...current, skinType: checked ? [...(current.skinType ?? []), code] : current.skinType?.filter(item => item !== code) }))
        }} />{label[locale]}
      </label>)}
    </fieldset>}
  </>
  return <>
    <div className="catalog-controls">
    <div className="catalog-toolbar">
      <Button type="button" className="filter-open secondary" aria-haspopup="dialog" aria-controls="catalog-filter-dialog"
        aria-expanded={opened} onClick={() => {
          if (!dialog.current?.open) {
            showAnimatedDialog(dialog.current)
            setOpened(true)
          }
        }}>
        <StoreIcon name="filter" />{t.filter}{active.length > 0 && <bdi className="filter-count">{formatCount.format(active.length)}</bdi>}
      </Button>
      {results > 0 && <p className="catalog-count" role="status">{locale === 'ar' ? <>{ui.results.ar} <bdi>{formatCount.format(results)}</bdi></> :
        <><bdi>{formatCount.format(results)}</bdi> {results === 1 ? 'result' : 'results'}</>}</p>}
      <details className="sort-control" ref={sortMenu} onKeyDown={event => {
        if (event.key !== 'Escape' || !event.currentTarget.open) return
        event.stopPropagation()
        event.currentTarget.open = false
        event.currentTarget.querySelector('summary')?.focus()
      }} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
      }}>
        <summary><span><small>{t.sort}</small><strong>{sorts[selectedSort][locale]}</strong></span><StoreIcon name="chevron-down" /></summary>
        <ul aria-label={t.sort}>
          {Object.entries(sorts).map(([code, label]) => <li key={code}><button type="button" value={code}
            aria-pressed={code === selectedSort} onClick={() => {
              if (sortMenu.current) {
                sortMenu.current.open = false
                sortMenu.current.querySelector('summary')?.focus()
              }
              if (code !== selectedSort) apply(changed(selection, 'sort', code, categories))
            }}>
            {label[locale]}{code === selectedSort && <StoreIcon name="check" />}
          </button></li>)}
        </ul>
      </details>
    </div>
    {active.length > 0 && <ul className="catalog-applied" aria-label={t.applied}>
      {active.map(filter => <li key={filter.key}><Button type="button" variant="secondary" onClick={() => apply(filter.next)}
        aria-label={t.remove + ' · ' + filter.label}>{filter.label}<StoreIcon name="close" /></Button></li>)}
    </ul>}
    </div>
    <dialog id="catalog-filter-dialog" className="responsive-sheet filter-dialog" aria-labelledby="filter-dialog-title" ref={dialog}
      onClose={() => setOpened(false)} onCancel={() => setDraft(selection)} onClick={event => {
      if (event.target === event.currentTarget) dismiss()
    }}>
      <div className="filter-sheet">
        <div className="section-heading filter-sheet-heading"><h2 id="filter-dialog-title">{t.filter}</h2>
          <IconAction className="filter-dismiss" icon="close" label={t.close} onClick={dismiss} />
        </div>
        <div className="filter-fields">{fields}</div>
        <div className="filter-commands">
          <Button type="button" disabled={!hasChanges} onClick={() => apply(draft)}>{t.view}{visible > 0 && <> <bdi>({formatCount.format(visible)})</bdi></>}</Button>
          <Button type="button" className="secondary" disabled={!listingQuery({ ...draft, q: undefined, sort: undefined }, locked)}
            onClick={clear}>{ui.clear[locale]}</Button>
        </div>
      </div>
    </dialog>
  </>
}
