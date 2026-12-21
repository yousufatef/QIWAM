'use client'

import { usePathname, useSearchParams } from 'next/navigation'
import { CompareSkeleton } from '@/components/store/loading-state'
import { ui } from '@/lib/catalog/copy'

export default function Loading() {
  const searchParams = useSearchParams()
  const hasProducts = Boolean(searchParams.get('a') || searchParams.get('b'))
  return <CompareSkeleton label={ui.loading[usePathname().startsWith('/ar/') ? 'ar' : 'en']} hasProducts={hasProducts} />
}
