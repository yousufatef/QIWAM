'use client'

import { usePathname } from 'next/navigation'
import { Spinner } from '@/components/shared/spinner'
import { ui } from '@/lib/catalog/copy'

export default function Loading() {
  const locale = usePathname().split('/')[1] === 'ar' ? 'ar' : 'en'
  return <div className="store-route-loading" aria-busy="true">
    <Spinner label={ui.loading[locale]} showLabel={false} className="store-route-spinner" />
  </div>
}
