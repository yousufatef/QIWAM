'use client'

import type { MouseEvent } from 'react'
import { StoreIcon } from '../store/icons'

export function clickedDialogBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false
  const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
  return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
}

export function DialogClose({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return <button type="button" className="admin-dialog-close" aria-label={label} onClick={onClick} disabled={disabled}>
    <StoreIcon name="close" />
  </button>
}
