import type { ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'secondary'

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  loading?: boolean
}

/** Native button foundation. Navigation remains an anchor styled with `.button`. */
export function Button({ variant = 'primary', loading = false, disabled = false, type = 'button',
  className = '', ...props }: ButtonProps) {
  const classes = ['q-button', `q-button--${variant}`, className].filter(Boolean).join(' ')
  return <button {...props} type={type} className={classes} disabled={disabled || loading}
    aria-busy={loading || undefined} />
}
