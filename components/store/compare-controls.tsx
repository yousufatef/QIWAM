'use client'

import Link from 'next/link'
import { useRef, useSyncExternalStore } from 'react'
import { SITE } from '@/config/site'
import { pathFor, ui } from '@/lib/catalog/copy'
import type { Locale } from '@/lib/catalog/types'

const key = SITE.storageKey + ':compare'
const changed = key + ':change'
const empty = '[]'
const copy = { en: { replace: 'Replace product', cancel: 'Cancel' }, ar: { replace: 'استبدل المنتج', cancel: 'إلغاء' } }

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
function useSelection() {
  return parse(useSyncExternalStore(subscribe, snapshot, () => empty))
}
function save(list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
    window.dispatchEvent(new Event(changed))
  } catch { /* Browser storage is unavailable. */ }
}
function compareUrl(locale: Locale, [a, b]: string[]) {
  return pathFor(locale, '/compare') + (a ? '?' + new URLSearchParams({ a, ...(b ? { b } : {}) }) : '')
}

export function CompareLink({ locale }: { locale: Locale }) {
  return <Link href={compareUrl(locale, useSelection())}>{ui.compare[locale]}</Link>
}

export function CompareToggle({ slug, locale }: { slug: string; locale: Locale }) {
  const selected = useSelection().includes(slug)
  const dialog = useRef<HTMLDialogElement>(null)
  const t = copy[locale]
  function toggle() {
    const list = parse(snapshot())
    if (list.includes(slug)) save(list.filter(item => item !== slug))
    else if (list.length < 2) save([...list, slug])
    else dialog.current?.showModal()
  }
  function replace() {
    const list = parse(snapshot())
    if (!list.includes(slug)) save([...list.slice(-1), slug])
    dialog.current?.close()
  }
  return <>
    <button type="button" className="secondary compare-toggle" aria-pressed={selected} onClick={toggle}>{ui[selected ? 'removeCompare' : 'addCompare'][locale]}</button>
    <dialog ref={dialog} className="confirm-dialog" aria-label={t.replace}>
      <p>{ui.replace[locale]}</p>
      <div className="row">
        <button type="button" className="secondary" onClick={() => dialog.current?.close()}>{t.cancel}</button>
        <button type="button" onClick={replace}>{t.replace}</button>
      </div>
    </dialog>
  </>
}

export function CompareTray({ locale, catalog }: { locale: Locale; catalog: Record<string, string> }) {
  const selection = useSelection().filter(slug => Object.hasOwn(catalog, slug))
  if (!selection.length) return null
  return <aside className="panel row compare-tray" aria-label={ui.compare[locale]}>
    {selection.map(slug => <Link key={slug} href={pathFor(locale, '/products/' + slug)}>{catalog[slug]}</Link>)}
    <Link className="button" href={compareUrl(locale, selection)}>{ui[selection.length === 2 ? 'compare' : 'choose'][locale]}</Link>
    <button type="button" className="secondary" onClick={() => save([])}>{ui.clear[locale]}</button>
  </aside>
}
