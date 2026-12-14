'use client'

import { usePathname } from 'next/navigation'
import { ui } from '@/lib/catalog/copy'
import { CheckoutSkeleton } from '@/components/store/loading-state'

export default function CheckoutLoading() {
  const locale = usePathname().split('/')[1] === 'ar' ? 'ar' : 'en'
  return <CheckoutSkeleton locale={locale} label={ui.loading[locale]} />
}
