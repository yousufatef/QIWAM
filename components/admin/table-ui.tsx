'use client'

import Link from 'next/link'
import { createContext, startTransition, useContext, useId, useOptimistic, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useStoreActionToast } from '../store/action-feedback'
import { Button } from '../shared/button'
import { ConfirmDialog } from '../shared/confirm-dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Popover, PopoverContent, PopoverTrigger } from '../shared/dashboard-overlays'
import { IconAction, StoreIcon, type IconName } from '@/components/store/icons'
import { useAdminLocale, useAdminText } from './navigation'
import { translateAdminError } from './copy'

export function AdminTableSearch({ label, placeholder, value, onChange, dir }: {
  label: string; placeholder: string; value: string; onChange: (value: string) => void; dir?: 'ltr' | 'rtl' | 'auto'
}) {
  const locale = useAdminLocale()
  const direction = dir ?? (locale === 'ar' ? 'rtl' : 'ltr')
  return <label className="admin-table-search" dir={direction}>
    <StoreIcon name="search" />
    <span className="visually-hidden">{label}</span>
    <input type="search" dir={value ? 'auto' : direction} placeholder={placeholder} value={value}
      onChange={event => onChange(event.currentTarget.value)} />
  </label>
}

export function AdminFilterPopover({ label, active, children, footer, open, onOpenChange, dir, icon = 'funnel' }: {
  label: string; active?: boolean; children: ReactNode; footer: ReactNode
  open?: boolean; onOpenChange?: (open: boolean) => void; dir?: 'ltr' | 'rtl'; icon?: IconName
}) {
  const locale = useAdminLocale()
  const title = useId()
  const direction = dir ?? (locale === 'ar' ? 'rtl' : 'ltr')
  return <Popover open={open} onOpenChange={onOpenChange}>
    <PopoverTrigger type="button" className="admin-table-filter-trigger" data-active={active} dir={direction}>
      <StoreIcon name={icon} />{label}<StoreIcon name="chevron-down" />
    </PopoverTrigger>
    <PopoverContent className="admin-table-filter-panel" aria-labelledby={title} dir={direction}>
      <h2 id={title}>{label}</h2>
      <div className="admin-filter-scroll">{children}</div>
      <div className="admin-filter-footer">{footer}</div>
    </PopoverContent>
  </Popover>
}

export function AdminQueryFilter({ label, applyLabel, formId, applied, children, icon }: {
  label: string; applyLabel: string; formId: string; applied: Record<string, string | undefined>; children: ReactNode; icon?: IconName
}) {
  const [open, setOpen] = useState(false)
  return <>
    {!open && Object.entries(applied).map(([name, value]) => value &&
      <input key={name} type="hidden" name={name} value={value} />)}
    <AdminFilterPopover label={label} icon={icon} active={Object.values(applied).some(Boolean)} open={open} onOpenChange={setOpen}
      footer={<Button type="submit" form={formId}>{applyLabel}</Button>}>
      {children}
    </AdminFilterPopover>
  </>
}

type FilterGroup = { key: string; label: string; options: { value: string; label: string }[] }
export type AdminFilterValues = Record<string, string[]>

export function AdminStatusFilter({ values, onChange }: { values: AdminFilterValues; onChange: (values: AdminFilterValues) => void }) {
  const tr = useAdminText()
  return <AdminTableFilter label={tr('Filter')} applyLabel={tr('Apply')} values={values} onChange={onChange} groups={[
    { key: 'status', label: tr('Status'), options: [{ value: 'active', label: tr('Active') }, { value: 'inactive', label: tr('Inactive') }] },
  ]} />
}

export function matchesAdminStatus(active: boolean, filters: AdminFilterValues) {
  return !filters.status?.length || filters.status.includes(active ? 'active' : 'inactive')
}

export function useAdminListStatus<T extends { code: string; active?: boolean }>(rows: T[]) {
  const router = useRouter()
  const [current, change] = useOptimistic(rows, (previous, update: { code: string; active: boolean }) =>
    previous.map(row => row.code === update.code ? { ...row, active: update.active } : row))
  function saved(code: string, active: boolean) {
    startTransition(() => { change({ code, active }); router.refresh() })
  }
  return [current, saved] as const
}

export function AdminStatusSwitch({ name, active, onChange }: { name: string; active: boolean; onChange?: (next: boolean) => Promise<void> }) {
  const locale = useAdminLocale()
  const tr = useAdminText()
  const notify = useStoreActionToast()
  const [pending, setPending] = useState(false)
  const status = tr(active ? 'Active' : 'Inactive')
  return <button type="button" role="switch" className="admin-status-switch" aria-checked={active} aria-label={name + ' · ' + tr('Status')}
    aria-busy={pending} disabled={pending || !onChange} onClick={async () => {
      if (!onChange || pending) return
      setPending(true)
      try {
        await onChange(!active)
        notify(locale === 'ar' ? 'تم تحديث الحالة.' : 'Status updated.')
      } catch (error) {
        notify(error instanceof Error ? translateAdminError(locale, error.message) : tr('The request failed.'), 'error')
      } finally { setPending(false) }
    }}><span className="admin-switch-track" /><span aria-hidden="true">{status}</span></button>
}

export function AdminTableFilter({ label, applyLabel, groups, values, onChange, dir, clearLabel }: {
  label: string; applyLabel: string; groups: FilterGroup[]; values: AdminFilterValues
  onChange: (values: AdminFilterValues) => void; dir?: 'ltr' | 'rtl'; clearLabel?: string
}) {
  const locale = useAdminLocale()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(values)
  return <AdminFilterPopover label={label} dir={dir} active={Object.values(values).some(group => group.length > 0)}
    open={open} onOpenChange={next => {
      if (next) setDraft(values)
      setOpen(next)
    }} footer={<>
      {(clearLabel || Object.values(draft).some(group => group.length > 0)) && <Button variant="secondary" type="button"
        disabled={!Object.values(draft).some(group => group.length > 0)} onClick={() => setDraft({})}>
        {clearLabel ?? (dir === 'rtl' || (!dir && locale === 'ar') ? 'مسح' : 'Clear')}
      </Button>}
      <Button type="button" onClick={() => { onChange(draft); setOpen(false) }}>{applyLabel}</Button>
    </>}>
    {groups.map(group => <fieldset key={group.key} className="admin-filter-group">
      <legend>{group.label}</legend>
      {group.options.map(option => <label key={option.value}>
        <input type="checkbox" checked={draft[group.key]?.includes(option.value) ?? false} onChange={event => {
          const checked = event.currentTarget.checked
          setDraft(current => {
            const selected = current[group.key] ?? []
            return { ...current, [group.key]: checked ? [...selected, option.value] : selected.filter(value => value !== option.value) }
          })
        }} />
        {option.label}
      </label>)}
    </fieldset>)}
  </AdminFilterPopover>
}

type Confirmation = {
  label: string; title: ReactNode; description: ReactNode; confirmLabel: string; cancelLabel: string
  dir?: 'ltr' | 'rtl' | 'auto'; icon?: IconName; onConfirm: () => void | Promise<void>
  errorMessage?: (error: unknown) => string; pendingLabel?: string; className?: string
}
const RowConfirmation = createContext<((confirmation: Confirmation) => void) | null>(null)

export function AdminRowActions({ label, children }: { label: string; children: ReactNode }) {
  const locale = useAdminLocale()
  const trigger = useRef<HTMLButtonElement>(null)
  const [confirmation, setConfirmation] = useState<Confirmation>()
  return <div className="admin-row-actions">
    <RowConfirmation.Provider value={setConfirmation}>
      <DropdownMenu dir={locale === 'ar' ? 'rtl' : 'ltr'} modal={false}>
        <DropdownMenuTrigger ref={trigger} className="admin-row-actions-trigger" aria-label={label} title={label}>
          <StoreIcon name="more" />
        </DropdownMenuTrigger>
        <DropdownMenuContent className="admin-row-actions-menu">
          {children}
        </DropdownMenuContent>
      </DropdownMenu>
    </RowConfirmation.Provider>
    {confirmation && <ConfirmDialog {...confirmation} initiallyOpen onDismiss={() => {
      setConfirmation(undefined)
      trigger.current?.focus()
    }}>{() => null}</ConfirmDialog>}
  </div>
}

export function AdminRowLink({ href, icon, label, text, scroll }: { href: string; icon: IconName; label: string; text: string; scroll?: boolean }) {
  return <DropdownMenuItem asChild>
    <Link className="admin-row-action" href={href} aria-label={label} scroll={scroll}>
      <StoreIcon name={icon} /><span>{text}</span>
    </Link>
  </DropdownMenuItem>
}

export function AdminRowCommand({ icon, label, onSelect }: { icon: IconName; label: string; onSelect: () => void }) {
  return <DropdownMenuItem className="admin-row-action" onSelect={onSelect}>
    <StoreIcon name={icon} /><span>{label}</span>
  </DropdownMenuItem>
}

export function AdminConfirmAction(props: Confirmation) {
  const request = useContext(RowConfirmation)
  const { label, icon = 'remove', ...dialog } = props
  if (request) return <DropdownMenuItem className="admin-row-action admin-row-action-danger" onSelect={() => request(props)}>
    <StoreIcon name={icon} />{label}
  </DropdownMenuItem>
  return <ConfirmDialog {...dialog}>
    {open => <IconAction icon={icon} label={label} text={label} tooltip={false} variant="destructive" onClick={open} />}
  </ConfirmDialog>
}
