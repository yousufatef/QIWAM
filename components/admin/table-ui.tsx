'use client'

import { useId, type ReactNode } from 'react'
import { ConfirmDialog } from '../shared/confirm-dialog'
import { IconAction, StoreIcon, type IconName } from '@/components/store/icons'

export function AdminTableSearch({ label, placeholder, value, onChange, dir }: {
  label: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  dir?: 'ltr' | 'rtl' | 'auto'
}) {
  return <label className="admin-table-search" dir={dir}>
    <StoreIcon name="search" />
    <span className="visually-hidden">{label}</span>
    <input type="search" dir="auto" placeholder={placeholder} value={value}
      onChange={event => onChange(event.currentTarget.value)} />
  </label>
}

export function AdminTableFilter({ label, fieldLabel, value, options, onChange, dir }: {
  label: string
  fieldLabel: string
  value: string
  options: Array<{ value: string; label: string }>
  onChange: (value: string) => void
  dir?: 'ltr' | 'rtl' | 'auto'
}) {
  const id = useId()
  return <details className="admin-table-filter" dir={dir}>
    <summary className="admin-table-filter-trigger" aria-controls={`${id}-panel`}>
      <StoreIcon name="filter" />
      <span>{label}</span>
      <StoreIcon name="chevron-down" />
    </summary>
    <div className="admin-table-filter-panel" id={`${id}-panel`}>
      <label htmlFor={`${id}-select`}>{fieldLabel}</label>
      <select id={`${id}-select`} value={value} onChange={event => onChange(event.currentTarget.value)}>
        {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  </details>
}

export function AdminRowActions({ label, children }: { label: string; children: ReactNode }) {
  return <details className="admin-row-actions" name="admin-row-actions">
    <summary className="admin-row-actions-trigger" aria-label={label} title={label}>
      <StoreIcon name="more" />
    </summary>
    <div className="admin-row-actions-menu" role="group" aria-label={label}>
      {children}
    </div>
  </details>
}

export function AdminConfirmAction({ label, title, description, confirmLabel, cancelLabel, dir, icon = 'remove', onConfirm }: {
  label: string
  title: string
  description: string
  confirmLabel: string
  cancelLabel: string
  dir?: 'ltr' | 'rtl' | 'auto'
  icon?: IconName
  onConfirm: () => void
}) {
  return <ConfirmDialog title={title} description={description} confirmLabel={confirmLabel} cancelLabel={cancelLabel}
    dir={dir} onConfirm={onConfirm}>
    {open => <IconAction icon={icon} label={label} text={label} tooltip={false} variant="destructive"
      onClick={event => {
        event.currentTarget.closest('details')?.removeAttribute('open')
        open()
      }} />}
  </ConfirmDialog>
}
