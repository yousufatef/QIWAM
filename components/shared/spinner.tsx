export function Spinner({ label, className = '', showLabel = true }: {
  label?: string
  className?: string
  showLabel?: boolean
}) {
  return <span
    className={['q-spinner-wrap', className].filter(Boolean).join(' ')}
    role={label ? 'status' : undefined}
    aria-label={label && !showLabel ? label : undefined}
  >
    <span className="q-spinner" aria-hidden="true" />
    {label && showLabel && <span>{label}</span>}
  </span>
}
