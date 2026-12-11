'use client'

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Button } from './button'

type ConfirmDialogProps = {
  title: string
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
    if (isOpen && !element.open) element.showModal()
    else if (!isOpen && element.open) element.close()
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
    <dialog ref={dialog} className={['admin-confirm-dialog', className].filter(Boolean).join(' ')} aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined} dir={dir}
      onCancel={event => { if (lock.current) event.preventDefault(); else setIsOpen(false) }}
      onClose={() => { setIsOpen(false); onDismiss?.() }}>
      <div className="stack">
        <h2 id={`${id}-title`}>{title}</h2>
        {description && <p id={`${id}-description`}>{description}</p>}
        {error && <div className="error" role="alert">{error}</div>}
        <div className="admin-confirm-dialog-actions">
          <Button type="button" variant="secondary" autoFocus disabled={pending} onClick={() => setIsOpen(false)}>{cancelLabel}</Button>
          <Button type="button" variant="destructive" loading={pending} onClick={confirm}>{pending ? pendingLabel ?? confirmLabel : confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  </>
}
