'use client'

import { Button } from '@/components/shared/button'
import { useAdminCopy } from '@/components/admin/navigation'

export default function AdminError({ reset }: { reset: () => void }) {
  const copy = useAdminCopy().error
  return <section className="panel stack" role="alert">
    <h1>{copy.title}</h1>
    <p>{copy.description}</p>
    <div><Button type="button" onClick={reset}>{copy.retry}</Button></div>
  </section>
}
