'use client'

import { useAdminCopy } from '@/components/admin/navigation'

export default function AdminError({ reset }: { reset: () => void }) {
  const copy = useAdminCopy().error
  return <section className="panel stack" role="alert">
    <h1>{copy.title}</h1>
    <p>{copy.description}</p>
    <div><button type="button" onClick={reset}>{copy.retry}</button></div>
  </section>
}
