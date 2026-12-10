import type { ReactNode } from 'react'
import { StoreIcon, type IconName } from './icons'

export function EmptyState({ title, description, icon, action, secondary, suggestions, variant = 'illustrative', heading = 'h2', error = false, titleId }: {
  title: string; description?: string; icon?: IconName; action?: ReactNode; secondary?: ReactNode; suggestions?: ReactNode;
  variant?: 'illustrative' | 'informational' | 'compact'; heading?: 'h1' | 'h2' | 'h3'; error?: boolean; titleId?: string;
}) {
  const Heading = heading
  return <section className={'empty-state store-empty store-empty--' + variant} role={error ? 'alert' : undefined} aria-labelledby={titleId}>
    {icon && <span className="store-empty-icon"><StoreIcon name={icon} /></span>}
    <div className="store-empty-copy">
      <Heading id={titleId}>{title}</Heading>
      {description && <p>{description}</p>}
    </div>
    {(action || secondary) && <div className="store-empty-actions">{action}{secondary}</div>}
    {suggestions}
  </section>
}
