'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/shared/button'
import { EmptyState } from '@/components/store/empty-state'
import { pathFor, ui } from '@/lib/catalog/copy'

const copy = {
  en: { title: 'This page couldn’t load', action: 'Try again' },
  ar: { title: 'تعذّر تحميل الصفحة', action: 'حاول مرة أخرى' },
}
export default function ErrorPage({ retry }: { retry: () => void }) {
  const locale = /^(\/ar)(\/|$)/.test(usePathname()) ? 'ar' : 'en'
  const t = copy[locale]
  return <EmptyState error variant="informational" heading="h1" title={t.title}
    action={<Button type="button" onClick={retry}>{t.action}</Button>}
    secondary={<Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link>} />
}
