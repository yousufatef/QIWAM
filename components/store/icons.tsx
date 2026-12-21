import Link from 'next/link'
import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'
import { Spinner } from '../shared/spinner'

export type IconName = 'shopping-bag' | 'compare' | 'heart' | 'remove' | 'close' | 'add' | 'edit' | 'discount' |
  'search' | 'filter' | 'account' | 'globe' | 'logout' | 'menu' | 'minus' | 'chevron-left' | 'chevron-right' |
  'chevron-down' | 'more' | 'check' | 'refresh' | 'swap' | 'external-link' | 'trash-2' | 'tag' | 'upload' | 'funnel' | 'eye' | 'archive' | 'truck' | 'shield' | 'leaf' | 'message'

export function StoreIcon({ name, filled = false }: { name: IconName; filled?: boolean }) {
  return <svg className="store-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {name === 'shopping-bag' && <>
      <path d="M5 8h14l-1 13H6L5 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>}
    {name === 'compare' && <>
      <path d="M4 7h16M4 17h16" />
      <path d="m8 3-4 4 4 4M16 13l4 4-4 4" />
    </>}
    {name === 'heart' && <path d="M20.8 8.6c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11A4.6 4.6 0 0 1 12 6.2a4.6 4.6 0 0 1 8.8 2.4Z"
      fill={filled ? 'currentColor' : 'none'} />}
    {(name === 'remove' || name === 'trash-2') && <path d="M4 7h16M10 11v6M14 11v6M5 7l1 14h12l1-14M9 7V4h6v3" />}
    {name === 'eye' && <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" /><circle cx="12" cy="12" r="2.5" /></>}
    {name === 'archive' && <path d="M3 4h18v4H3zM5 8v12h14V8m-9 4h4" />}
    {name === 'truck' && <><path d="M3 7h11v11H3z" /><path d="M14 11h4l3 3v4h-7z" /><circle cx="7.5" cy="19" r="1.5" /><circle cx="17.5" cy="19" r="1.5" /></>}
    {name === 'shield' && <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>}
    {name === 'leaf' && <><path d="M20 4C10 4 5 8 5 15a5 5 0 0 0 5 5c7 0 11-6 10-16Z" /><path d="M4 21c3-5 7-8 12-11" /></>}
    {name === 'message' && <path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l-2 2v-9.5A7.5 7.5 0 0 1 10.5 4h2A7.5 7.5 0 0 1 20 11.5Z" />}
    {name === 'close' && <path d="m18 6-12 12M6 6l12 12" />}
    {name === 'add' && <path d="M12 5v14M5 12h14" />}
    {name === 'edit' && <>
      <path d="m14 5 5 5M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
    </>}
    {name === 'search' && <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>}
    {name === 'filter' && <path d="M4 6h16M7 12h10m-7 6h4" />}
    {name === 'upload' && <path d="M12 16V3m-5 5 5-5 5 5M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />}
    {name === 'funnel' && <path d="M3.5 4.5h17L14 12v5l-4 2v-7Z" fill="currentColor" />}
    {name === 'discount' && <g transform="rotate(-12 12 12)">
      <path d="M5 4.5h14a3 3 0 0 1 3 3v2a2.5 2.5 0 0 0 0 5v2a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-2a2.5 2.5 0 0 0 0-5v-2a3 3 0 0 1 3-3Z" />
      <path d="m9.5 15 5-6" />
      <path d="M9.5 9.5h.01m4.99 5h.01" strokeWidth="2.5" />
    </g>}
    {name === 'tag' && <><path d="M3 4h8.5L21 13.5 13.5 21 4 11.5 3 4Z" /><circle cx="8" cy="8" r="1" /></>}
    {name === 'account' && <><circle cx="12" cy="8" r="3.5" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></>}
    {name === 'globe' && <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>}
    {name === 'logout' && <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>}
    {name === 'minus' && <path d="M5 12h14" />}
    {name === 'menu' && <path d="M4 6h16M4 12h16M4 18h16" />}
    {name === 'chevron-left' && <path d="m15 18-6-6 6-6" />}
    {name === 'chevron-right' && <path d="m9 18 6-6-6-6" />}
    {name === 'chevron-down' && <path d="m6 9 6 6 6-6" />}
    {name === 'check' && <path d="m5 12 4 4L19 6" />}
    {name === 'refresh' && <><path d="M20 7v5h-5" /><path d="M20 12a8 8 0 1 1-2.34-5.66L20 9" /></>}
    {name === 'swap' && <><path d="m16 3 4 4-4 4" /><path d="M20 7H4" /><path d="m8 21-4-4 4-4" /><path d="M4 17h16" /></>}
    {name === 'external-link' && <><path d="M14 4h6v6" /><path d="m20 4-9 9" /><path d="M18 13v6a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6" /></>}
    {name === 'more' && <g fill="currentColor" stroke="none">
      <circle cx="12" cy="5" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="12" cy="19" r="1.5" />
    </g>}
  </svg>
}

type IconActionProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label' | 'title'> & {
  icon: IconName
  label: string
  tooltip?: string | false
  size?: 'md' | 'lg'
  variant?: 'primary' | 'secondary' | 'quiet' | 'destructive'
  href?: string
  pressed?: boolean
  success?: boolean
  loading?: boolean
  badge?: ReactNode
  badgeClassName?: string
  text?: string
  ref?: Ref<HTMLButtonElement>
}

/** Named action control for compact icon-only actions or icon-and-text actions. A supplied href renders as a link. */
export function IconAction({ icon, label, tooltip, size = 'md', variant = 'secondary', href, pressed, success = false,
  loading, badge, badgeClassName, text, className = '', type = 'button', ref, disabled, ...buttonProps }: IconActionProps) {
  const classes = ['icon-action', `icon-action--${size}`, `icon-action--${variant}`, text ? 'icon-action--labeled' : '', className].filter(Boolean).join(' ')
  const title = tooltip === false ? undefined : tooltip ?? label
  const content = <>
    {loading ? <Spinner className="q-spinner--button" /> :
      <StoreIcon name={success ? 'check' : icon} filled={!success && icon === 'heart' && pressed === true} />}
    {text && <span className="icon-action-text">{text}</span>}
    {badge !== undefined && <span aria-hidden="true" className={['icon-action-badge', badgeClassName].filter(Boolean).join(' ')}>{badge}</span>}
  </>

  if (href) {
    const linkProps = { className: classes, 'aria-label': label, title,
      'aria-haspopup': buttonProps['aria-haspopup'], 'aria-controls': buttonProps['aria-controls'] }
    return href.startsWith('#') ? <a href={href} {...linkProps}>{content}</a> :
      <Link href={href} {...linkProps}>{content}</Link>
  }

  return <button {...buttonProps} ref={ref} type={type} disabled={disabled || loading} className={classes} aria-label={label} title={title}
    aria-pressed={pressed} aria-busy={loading || undefined}>
    {content}
  </button>
}
