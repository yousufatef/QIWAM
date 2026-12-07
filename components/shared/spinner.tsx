export function Spinner({ label, className = '' }: { label?: string; className?: string }) {
  return <span className={['q-spinner-wrap', className].filter(Boolean).join(' ')} role={label ? 'status' : undefined}>
    <span className="q-spinner" aria-hidden="true" />
    {label && <span>{label}</span>}
  </span>
}
