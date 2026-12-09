import type { ButtonHTMLAttributes, Ref } from 'react'
import { Spinner } from './spinner'

export type ButtonVariant = 'primary' | 'secondary' | 'destructive'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  ref?: Ref<HTMLButtonElement>
  variant?: ButtonVariant
  loading?: boolean
}

/** Native button foundation. Navigation remains an anchor styled with `.button`. */
export function Button({ ref, variant = 'primary', loading = false, disabled = false, type = 'button',
  className = '', children, ...props }: ButtonProps) {
  const classes = ['q-button', `q-button--${variant}`, className].filter(Boolean).join(' ')
  const ariaBusy = loading ? true : props['aria-busy']
  return <button {...props} ref={ref} type={type} className={classes} disabled={disabled || loading}
    aria-busy={ariaBusy}>{loading && <Spinner className="q-spinner--button" />}{children}</button>
}
