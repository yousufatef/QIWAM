'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { EmptyState } from '@/components/store/empty-state'
import { pathFor, ui } from '@/lib/catalog/copy'

export default function NotFound() {
  const locale = usePathname().split('/')[1] === 'ar' ? 'ar' : 'en'
  return <EmptyState variant="informational" heading="h1" icon="search"
    title={locale === 'ar' ? 'لم نجد هذه الصفحة' : 'We couldn’t find this page'}
    action={<Link className="button" href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>} />
}
