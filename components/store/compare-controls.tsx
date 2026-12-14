'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SITE } from '@/config/site'
import { comparisonHref, matchCompareChoices, type CompareChoice } from '@/lib/catalog/compare-selection'
import { pathFor, ui } from '@/lib/catalog/copy'
import { searchQueryLimit } from '@/lib/catalog/search-query'
import type { Locale } from '@/lib/catalog/types'
import { Button } from '@/components/shared/button'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'
import { IconAction } from './icons'
import { CompareThumbnail } from './compare-thumbnail'
import { CatalogEmptyState } from './catalog-empty-state'
import { useStoreActionToast, useTransientSuccess } from './action-feedback'

const key = SITE.storageKey + ':compare'
const changed = key + ':change'
const empty = '[]'
const copy = {
  en: { added: 'Added to comparison.', removed: 'Removed from comparison.', error: 'Could not update comparison. Try again.',
    cleared: 'Comparison cleared.',
    replace: 'Replace product', cancel: 'Cancel', close: 'Close comparison chooser', choose: 'Compare with…', title: 'Choose a product to compare',
    sameCategory: 'Products in the same category', allCategories: 'Choose from all categories' },
  ar: { added: 'تمت الإضافة إلى المقارنة.', removed: 'تمت الإزالة من المقارنة.', error: 'تعذّر تحديث المقارنة. حاول مرة أخرى.',
    cleared: 'تم مسح المقارنة.',
    replace: 'استبدل المنتج', cancel: 'إلغاء', close: 'أغلق نافذة المقارنة', choose: 'قارن مع…', title: 'اختر منتجًا للمقارنة',
    sameCategory: 'منتجات من الفئة نفسها', allCategories: 'اختر من جميع الفئات' },
}

function snapshot() {
  try { return localStorage.getItem(key) ?? empty } catch { return empty }
}
function parse(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === 'string'))].slice(0, 2) : []
  } catch { return [] }
}
function subscribe(listener: () => void) {
  window.addEventListener(changed, listener)
  window.addEventListener('storage', listener)
  return () => { window.removeEventListener(changed, listener); window.removeEventListener('storage', listener) }
}
export function useCompareSelection() {
  return parse(useSyncExternalStore(subscribe, snapshot, () => empty))
}
export function saveCompareSelection(list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify([...new Set(list)].slice(0, 2)))
    window.dispatchEvent(new Event(changed))
    return true
  } catch {
    return false
  }
}
export function CompareLink({ locale }: { locale: Locale }) {
  const label = ui.compare[locale]
  return <IconAction icon="compare" label={label} href={comparisonHref(locale, useCompareSelection())}
    variant="quiet" className="header-icon-action" />
}

export function RestoreComparison({ a, b }: { a: string; b?: string }) {
  useEffect(() => {
    if (!parse(snapshot()).length) saveCompareSelection([a, ...(b ? [b] : [])])
  }, [a, b])
  return null
}

export function CompareToggle({ slug, locale, iconOnly = false, productTitle }: {
  slug: string; locale: Locale; iconOnly?: boolean; productTitle?: string;
}) {
  const selected = useCompareSelection().includes(slug)
  const dialog = useRef<HTMLDialogElement>(null)
  const t = copy[locale]
  const notify = useStoreActionToast()
  const { success, showSuccess } = useTransientSuccess()
  const label = ui[selected ? 'removeCompare' : 'addCompare'][locale]
  const actionLabel = productTitle ? label + ' · ' + productTitle : label
  function report(saved: boolean, message: string, successState: boolean) {
    if (!saved) {
      notify(t.error, 'error')
      return
    }
    if (successState) showSuccess()
    notify(message)
  }
  function toggle() {
    const list = parse(snapshot())
    if (list.includes(slug)) report(saveCompareSelection(list.filter(item => item !== slug)), t.removed, true)
    else if (list.length < 2) report(saveCompareSelection([...list, slug]), t.added, true)
    else showAnimatedDialog(dialog.current)
  }
  function replace() {
    const list = parse(snapshot())
    if (list.includes(slug)) {
      void closeAnimatedDialog(dialog.current)
      return
    }
    const saved = saveCompareSelection([...list.slice(-1), slug])
    report(saved, t.added, true)
    if (saved) void closeAnimatedDialog(dialog.current)
  }
  return <>
    {iconOnly ? <IconAction icon="compare" label={actionLabel} pressed={selected} success={success}
      className="compare-toggle" onClick={toggle} /> :
      <Button type="button" className="secondary compare-toggle" aria-pressed={selected} onClick={toggle}>{label}</Button>}
    <dialog ref={dialog} className="confirm-dialog" aria-label={t.replace}>
      <p>{ui.replace[locale]}</p>
      <div className="row">
        <Button type="button" className="secondary" onClick={() => { void closeAnimatedDialog(dialog.current) }}>{t.cancel}</Button>
        <Button type="button" onClick={replace}>{t.replace}</Button>
      </div>
    </dialog>
  </>
}

export function ComparePicker({ locale, anchor, choices }: { locale: Locale; anchor: CompareChoice; choices: CompareChoice[] }) {
  const t = copy[locale]
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const available = matchCompareChoices(choices, anchor, '')
  const shown = query.trim() ? matchCompareChoices(available, anchor, query) : available
  function open() {
    setQuery('')
    showAnimatedDialog(dialog.current)
    input.current?.focus()
  }
  const close = () => { void closeAnimatedDialog(dialog.current) }
  return <>
    <Button ref={trigger} className="secondary compare-picker-trigger" type="button" aria-haspopup="dialog" onClick={open}>{t.choose}</Button>
    <dialog ref={dialog} className="compare-picker" aria-label={t.title}
      onClose={() => trigger.current?.focus({ preventScroll: true })}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close() } }}
      onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="stack compare-picker-body">
        <div className="section-heading"><h2>{t.title}</h2>
          <IconAction icon="close" label={t.close} onClick={close} /></div>
        {available.length ? <>
          <label>{ui.search[locale]}
            <input ref={input} type="search" dir="auto" maxLength={searchQueryLimit} value={query} onChange={event => setQuery(event.target.value)} />
          </label>
          {shown.length ? <>
            <p className="muted" role="status">{t.sameCategory} · {shown.length}</p>
            <ul className="compare-picker-results">
              {shown.map(choice => <li key={choice.slug}>
                <Link prefetch={false} href={comparisonHref(locale, [anchor.slug, choice.slug], { aSku: anchor.sku, bSku: choice.sku })}
                  onNavigate={() => { saveCompareSelection([anchor.slug, choice.slug]); close() }}>
                  <CompareThumbnail src={choice.thumbnail} /><span>{choice.title}</span>
                </Link>
              </li>)}
            </ul>
          </> : <CatalogEmptyState locale={locale} variant="search-empty" query={query} onClearSearch={() => {
            setQuery('')
            input.current?.focus()
          }} />}
        </> : <CatalogEmptyState locale={locale} variant="section-empty" />}
        {shown.length > 0 && <Link className="compare-all-categories" prefetch={false}
          href={comparisonHref(locale, [anchor.slug], { aSku: anchor.sku })} onNavigate={close}>{t.allCategories}</Link>
        }
      </div>
    </dialog>
  </>
}

export function CompareTray({ locale, catalog }: { locale: Locale; catalog: CompareChoice[] }) {
  const [first, second] = useCompareSelection().map(slug => catalog.find(choice => choice.slug === slug)).filter(choice => choice !== undefined)
  const notify = useStoreActionToast()
  const t = copy[locale]
  if (!first) return null
  function clear() {
    if (saveCompareSelection([])) notify(t.cleared)
    else notify(t.error, 'error')
  }
  return <aside className="panel row compare-tray" aria-label={ui.compare[locale]}>
    {[first, ...(second ? [second] : [])].map(choice =>
      <Link className="compare-tray-item" key={choice.slug} href={pathFor(locale, '/products/' + choice.slug)}>
        <CompareThumbnail src={choice.thumbnail} />{choice.title}
      </Link>)}
    {second ? <Link className="button" href={comparisonHref(locale, [first.slug, second.slug])}>{ui.compare[locale]}</Link> :
      <ComparePicker locale={locale} anchor={first} choices={catalog} />}
    <IconAction icon="trash-2" label={ui.clear[locale]} tooltip={ui.clear[locale]} variant="quiet" onClick={clear} />
  </aside>
}
