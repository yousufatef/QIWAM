'use client'

import { useEffect, useId, useRef, useState, type ReactNode, type FormEvent } from 'react'
import { Button } from './button'

type ConfirmDialogProps = {
  title: string
  description?: ReactNode
  confirmLabel: string
  cancelLabel: string
  dir?: 'ltr' | 'rtl' | 'auto'
  onConfirm: () => void
  children: (open: () => void) => ReactNode
}

export function ConfirmDialog({ title, description, confirmLabel, cancelLabel, dir, onConfirm, children }: ConfirmDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  const [isOpen, setIsOpen] = useState(false)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (isOpen && !element.open) element.showModal()
    else if (!isOpen && element.open) element.close()
  }, [isOpen])

  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onConfirm()
    setIsOpen(false)
  }

  return <>
    {children(() => setIsOpen(true))}
    <dialog ref={dialog} className="admin-confirm-dialog" aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined} dir={dir}
      onCancel={() => setIsOpen(false)} onClose={() => setIsOpen(false)}>
      <form className="stack" onSubmit={confirm}>
        <h2 id={`${id}-title`}>{title}</h2>
        {description && <p id={`${id}-description`}>{description}</p>}
        <div className="admin-confirm-dialog-actions">
          <Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>{cancelLabel}</Button>
          <Button type="submit" variant="destructive">{confirmLabel}</Button>
        </div>
      </form>
    </dialog>
  </>
}
