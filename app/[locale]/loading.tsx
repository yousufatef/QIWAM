'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'
import { HomeLoader, PageLoader } from '../../components/store/loading-state'

export default function Loading() {
  const [, prefix, ...segments] = usePathname().split('/')
  const locale = prefix === 'ar' ? 'ar' : 'en'
  const isHome = !prefix || ((prefix === 'ar' || prefix === '_en') && !segments.some(Boolean))

  if (isHome) return <HomeLoader locale={locale} label={ui.loading[locale]} />
  return <PageLoader label={ui.loading[locale]} />
}
