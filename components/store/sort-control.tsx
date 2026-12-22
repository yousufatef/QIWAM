'use client'

import { useEffect, useRef } from 'react'
import { sorts } from '@/lib/catalog/copy'
import type { Locale } from '@/lib/catalog/types'
import { StoreIcon } from './icons'

type SortKey = keyof typeof sorts
const allSorts = Object.keys(sorts) as SortKey[]

export function SortControl({ label, locale, selectedSort, options = allSorts, onChange }: {
  label: string
  locale: Locale
  selectedSort: SortKey
  options?: readonly SortKey[]
  onChange: (value: SortKey) => void
}) {
  const sortMenu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const menu = sortMenu.current
    if (!menu) return
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false
    }
    document.addEventListener('pointerdown', dismissOutside)
    return () => document.removeEventListener('pointerdown', dismissOutside)
  }, [])

  return <details className="sort-control" ref={sortMenu} onKeyDown={event => {
    if (event.key !== 'Escape' || !event.currentTarget.open) return
    event.stopPropagation()
    event.currentTarget.open = false
    event.currentTarget.querySelector('summary')?.focus()
  }} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false
  }}>
    <summary><span><small>{label}</small><strong>{sorts[selectedSort][locale]}</strong></span><StoreIcon name="chevron-down" /></summary>
    <ul aria-label={label}>
      {options.map(code => <li key={code}><button type="button" value={code}
        aria-pressed={code === selectedSort} onClick={() => {
          if (sortMenu.current) {
            sortMenu.current.open = false
            sortMenu.current.querySelector('summary')?.focus()
          }
          if (code !== selectedSort) onChange(code)
        }}>
        {sorts[code][locale]}{code === selectedSort && <StoreIcon name="check" />}
      </button></li>)}
    </ul>
  </details>
}
