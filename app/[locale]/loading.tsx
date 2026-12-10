'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'
import { PageLoader } from '../../components/store/loading-state'

export default function Loading() {
  const locale = usePathname().split('/')[1] === 'ar' ? 'ar' : 'en'
  return <PageLoader label={ui.loading[locale]} />
}
