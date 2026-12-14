import { animate } from 'motion/react'

type DialogAnimation = ReturnType<typeof animate>
type DialogState = {
  animation?: DialogAnimation
  closing?: Promise<void>
  backdropTimer?: number
  cancel: (event: Event) => void
  cleanup: () => void
  x: number
  y: number
  scale: number
}

const states = new WeakMap<HTMLDialogElement, DialogState>()
const backdropTimers = new WeakMap<HTMLDialogElement, number>()
const spring = { type: 'spring' as const, stiffness: 300, damping: 34, mass: 0.9 }

function motionOrigin(dialog: HTMLDialogElement) {
  const rtl = getComputedStyle(dialog).direction === 'rtl'
  const classes = dialog.classList
  if (classes.contains('bag-drawer')) return { x: rtl ? -22 : 22, y: 0, scale: 1 }
  if (classes.contains('admin-mobile-sidebar-dialog')) return { x: rtl ? 22 : -22, y: 0, scale: 1 }
  if (classes.contains('search-dialog')) return { x: 0, y: -14, scale: 1 }
  if (classes.contains('responsive-sheet')) {
    const mobile = window.matchMedia('(max-width: 60rem)').matches
    return mobile ? { x: 0, y: 28, scale: 1 } : { x: rtl ? -18 : 18, y: 0, scale: 1 }
  }
  return { x: 0, y: 10, scale: 0.975 }
}

function clearDialogAnimation(dialog: HTMLDialogElement, state: DialogState) {
  state.animation?.stop()
  dialog.style.removeProperty('opacity')
  dialog.style.removeProperty('transform')
  if (state.backdropTimer !== undefined) window.clearTimeout(state.backdropTimer)
  if (dialog.style.getPropertyValue('--dialog-backdrop-opacity') === '0') {
    const timer = window.setTimeout(() => {
      if (!dialog.open && backdropTimers.get(dialog) === timer) {
        dialog.style.removeProperty('--dialog-backdrop-opacity')
        backdropTimers.delete(dialog)
      }
    }, 240)
    state.backdropTimer = timer
    backdropTimers.set(dialog, timer)
  } else dialog.style.removeProperty('--dialog-backdrop-opacity')
  dialog.removeEventListener('cancel', state.cancel)
  dialog.removeEventListener('close', state.cleanup)
  states.delete(dialog)
}

/** Opens a native modal before the next paint and animates it from its actual entrance edge. */
export function showAnimatedDialog(dialog: HTMLDialogElement | null) {
  if (!dialog || dialog.open) return
  const previousBackdropTimer = backdropTimers.get(dialog)
  if (previousBackdropTimer !== undefined) {
    window.clearTimeout(previousBackdropTimer)
    backdropTimers.delete(dialog)
  }
  const origin = motionOrigin(dialog)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const state: DialogState = {
    ...origin,
    cancel: event => {
      if (dialog.hasAttribute('data-motion-manual-cancel')) return
      event.preventDefault()
      void closeAnimatedDialog(dialog)
    },
    cleanup: () => clearDialogAnimation(dialog, state),
  }
  states.set(dialog, state)

  if (reduced) {
    dialog.showModal()
    dialog.addEventListener('cancel', state.cancel)
    dialog.addEventListener('close', state.cleanup, { once: true })
    return
  }

  dialog.style.opacity = '0'
  dialog.style.transform = `translate3d(${origin.x}px, ${origin.y}px, 0) scale(${origin.scale})`
  dialog.style.setProperty('--dialog-backdrop-opacity', '0')
  dialog.showModal()
  dialog.addEventListener('cancel', state.cancel)
  dialog.addEventListener('close', state.cleanup, { once: true })
  dialog.style.setProperty('--dialog-backdrop-opacity', '1')
  state.animation = animate(dialog, { opacity: [0, 1], x: [origin.x, 0], y: [origin.y, 0], scale: [origin.scale, 1] }, spring)
  void state.animation.then(() => {
    if (states.get(dialog) !== state || state.closing) return
    dialog.style.removeProperty('opacity')
    dialog.style.removeProperty('transform')
    state.animation = undefined
  })
}

/** Runs the exit spring and backdrop fade while the native dialog remains mounted and modal. */
export function closeAnimatedDialog(dialog: HTMLDialogElement | null): Promise<void> {
  if (!dialog?.open) return Promise.resolve()
  let state = states.get(dialog)
  if (!state) {
    const origin = motionOrigin(dialog)
    state = {
      ...origin,
      cancel: event => {
        if (dialog.hasAttribute('data-motion-manual-cancel')) return
        event.preventDefault()
        void closeAnimatedDialog(dialog)
      },
      cleanup: () => clearDialogAnimation(dialog, state!),
    }
    states.set(dialog, state)
    dialog.addEventListener('cancel', state.cancel)
    dialog.addEventListener('close', state.cleanup, { once: true })
  }
  if (state.closing) return state.closing

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    dialog.close()
    return Promise.resolve()
  }

  const current = state
  current.animation?.stop()
  dialog.style.setProperty('--dialog-backdrop-opacity', '0')
  current.closing = animate(dialog, {
    opacity: 0,
    x: current.x * 0.72,
    y: current.y * 0.72,
    scale: current.scale + (1 - current.scale) * 0.6,
  }, spring).then(() => {
    if (states.get(dialog) === current && dialog.open) dialog.close()
  })
  return current.closing
}
