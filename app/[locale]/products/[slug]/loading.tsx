'use client'

import { usePathname } from 'next/navigation'
import { ProductDetailsSkeleton } from '@/components/store/loading-state'
import { ui } from '@/lib/catalog/copy'

export default function Loading() {
  return <ProductDetailsSkeleton label={ui.loading[usePathname().startsWith('/ar/') ? 'ar' : 'en']} />
}
