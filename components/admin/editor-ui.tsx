import type { ReactNode } from 'react'
import Link from 'next/link'
import { Button } from '@/components/shared/button'
import { IconAction } from '@/components/store/icons'

export type AdminEditorTitle = { title: string; description?: string; backHref: string; backLabel: string; cancelLabel: string }

export function AdminEditorHeader({ heading, submitLabel, busy, disabled, extraAction }: {
  heading: AdminEditorTitle
  submitLabel: string
  busy?: boolean
  disabled?: boolean
  extraAction?: ReactNode
}) {
  return <header className="admin-editor-header">
    <div className="flex min-w-0 items-start gap-2">
      <IconAction icon="chevron-left" href={heading.backHref} label={heading.backLabel}
        tooltip={false} variant="quiet" className="admin-editor-back icon-action--previous" />
      <div className="min-w-0">
        <h1>{heading.title}</h1>
        {heading.description && <p>{heading.description}</p>}
      </div>
    </div>
    <div className="admin-editor-actions flex flex-wrap gap-3">
      <Link href={heading.backHref} className="q-button q-button--secondary">{heading.cancelLabel}</Link>
      <Button type="submit" variant={extraAction ? 'secondary' : 'primary'} loading={busy} disabled={disabled}>{submitLabel}</Button>
      {extraAction}
    </div>
  </header>
}

export function AdminEditorSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="admin-editor-section">
    <h2>{title}</h2>
    <div className="panel stack">{children}</div>
  </section>
}
