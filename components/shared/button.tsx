import type { ButtonHTMLAttributes } from 'react'
import { Spinner } from './spinner'

export type ButtonVariant = 'primary' | 'secondary'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  loading?: boolean
}

/** Native button foundation. Navigation remains an anchor styled with `.button`. */
export function Button({ variant = 'primary', loading = false, disabled = false, type = 'button',
  className = '', children, ...props }: ButtonProps) {
  const classes = ['q-button', `q-button--${variant}`, className].filter(Boolean).join(' ')
  return <button {...props} type={type} className={classes} disabled={disabled || loading}
    aria-busy={loading || undefined}>{loading && <Spinner className="q-spinner--button" />}{children}</button>
}
