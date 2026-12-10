'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { StoreIcon } from './icons'

type ToastKind = 'success' | 'error'
type Toast = { id: number; message: string; kind: ToastKind; exiting: boolean }
type Notify = (message: string, kind?: ToastKind) => void

export function StoreNotice({ children, error = false, className = '', ref, focusable = false }: {
  children?: ReactNode; error?: boolean; className?: string; ref?: Ref<HTMLParagraphElement>; focusable?: boolean;
}) {
  return <p ref={ref} tabIndex={focusable ? -1 : undefined} role={error ? 'alert' : 'status'}
    className={'store-notice' + (error ? ' store-notice--error ' : ' ') + className}>{children}</p>
}

const ToastContext = createContext<Notify | undefined>(undefined)

export function useStoreActionToast() {
  const notify = useContext(ToastContext)
  if (!notify) throw new Error('Store action feedback must be used inside StoreActionFeedbackProvider.')
  return notify
}

export function useTransientSuccess() {
  const [success, setSuccess] = useState(false)
  const timer = useRef<number | undefined>(undefined)
  const reset = useCallback(() => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
    timer.current = undefined
    setSuccess(false)
  }, [])
  const showSuccess = useCallback(() => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
    setSuccess(true)
    timer.current = window.setTimeout(() => {
      timer.current = undefined
      setSuccess(false)
    }, 700)
  }, [])

  useEffect(() => () => {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
  }, [])

  return { success, showSuccess, reset }
}

export function StoreActionFeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const nextId = useRef(0)
  const timers = useRef(new Map<number, number[]>())

  const notify = useCallback<Notify>((message, kind = 'success') => {
    const id = ++nextId.current
    const duration = kind === 'error' ? 5000 : 3200
    setToasts(items => [...items.filter(item => item.message !== message || item.kind !== kind).slice(-1), { id, message, kind, exiting: false }])
    const exitTimer = window.setTimeout(() => {
      setToasts(items => items.map(item => item.id === id ? { ...item, exiting: true } : item))
    }, duration - 250)
    const removeTimer = window.setTimeout(() => {
      setToasts(items => items.filter(item => item.id !== id))
      timers.current.delete(id)
    }, duration)
    timers.current.set(id, [exitTimer, removeTimer])
  }, [])

  useEffect(() => () => {
    for (const scheduled of timers.current.values()) {
      for (const timer of scheduled) window.clearTimeout(timer)
    }
  }, [])

  return <ToastContext.Provider value={notify}>
    {children}
    <div className="store-action-toasts">
      {toasts.map(item => <div key={item.id} className={'store-action-toast store-action-toast--' + item.kind}
        data-exiting={item.exiting || undefined} role={item.kind === 'error' ? 'alert' : 'status'}
        aria-live={item.kind === 'error' ? 'assertive' : 'polite'} aria-atomic="true">
        <StoreIcon name={item.kind === 'error' ? 'close' : 'check'} />
        <span>{item.message}</span>
      </div>)}
    </div>
  </ToastContext.Provider>
}
