'use client'

import { usePathname } from 'next/navigation'
import { CompareSkeleton } from '@/components/store/loading-state'
import { ui } from '@/lib/catalog/copy'

export default function Loading() {
  return <CompareSkeleton label={ui.loading[usePathname().startsWith('/ar/') ? 'ar' : 'en']} />
}
