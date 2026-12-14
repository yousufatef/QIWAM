'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from './button'
import { clickedDialogBackdrop, DialogClose } from './dialog-dismissal'
import { closeAnimatedDialog, showAnimatedDialog } from './motion-dialog'

type ConfirmDialogProps = {
  title: ReactNode
  description?: ReactNode
  confirmLabel: string
  cancelLabel: string
  dir?: 'ltr' | 'rtl' | 'auto'
  onConfirm: () => void | Promise<void>
  errorMessage?: (error: unknown) => string
  pendingLabel?: string
  className?: string
  initiallyOpen?: boolean
  onDismiss?: () => void
  children: (open: () => void) => ReactNode
}

export function ConfirmDialog({ title, description, confirmLabel, cancelLabel, dir, onConfirm, errorMessage, pendingLabel, initiallyOpen = false, onDismiss, children, className }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [isOpen, setIsOpen] = useState(initiallyOpen)
  const lock = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (isOpen && !element.open) showAnimatedDialog(element)
    else if (!isOpen && element.open) void closeAnimatedDialog(element)
  }, [isOpen])

  async function confirm() {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try {
      await onConfirm()
      setIsOpen(false)
    } catch (reason) {
      setError(errorMessage?.(reason) ?? (reason instanceof Error ? reason.message : confirmLabel))
    } finally {
      lock.current = false
      setPending(false)
    }
  }

  return <>
    {children(() => { setError(''); setIsOpen(true) })}
    <dialog ref={dialog} data-motion-manual-cancel className={['admin-confirm-dialog', className].filter(Boolean).join(' ')} aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined} dir={dir}
      onCancel={event => { event.preventDefault(); if (!lock.current) setIsOpen(false) }}
      onClick={event => { if (!lock.current && clickedDialogBackdrop(event)) setIsOpen(false) }}
      onClose={() => { setIsOpen(false); onDismiss?.() }}>
      <div className="stack">
        <div className="admin-dialog-heading"><h2 id={`${id}-title`}>{title}</h2>
          <DialogClose label={dir === 'rtl' ? 'إغلاق' : 'Close'} disabled={pending} onClick={() => setIsOpen(false)} /></div>
        {description && <div id={`${id}-description`}>{description}</div>}
        {error && <div className="error" role="alert">{error}</div>}
        <div className="admin-confirm-dialog-actions">
          <Button type="button" variant="secondary" autoFocus disabled={pending} onClick={() => setIsOpen(false)}>{cancelLabel}</Button>
          <Button type="button" variant="destructive" loading={pending} onClick={confirm}>{pending ? pendingLabel ?? confirmLabel : confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  </>
}
