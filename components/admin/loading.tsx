'use client'

import { Spinner } from '@/components/shared/spinner'
import { useAdminCopy } from './navigation'

export function AdminLoading() {
  const label = useAdminCopy().shell.loading
  return <div className="panel admin-loading"><Spinner label={label} showLabel={false} /></div>
}
