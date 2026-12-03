'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { pathFor, ui } from '@/lib/catalog/copy'

const copy = {
  en: { title: 'The catalog couldn’t load', action: 'Try again' },
  ar: { title: 'تعذّر تحميل الكتالوج', action: 'حاول مرة أخرى' },
}
export default function ErrorPage({ reset }: { reset: () => void }) {
  const locale = /^(\/ar)(\/|$)/.test(usePathname()) ? 'ar' : 'en'
  const t = copy[locale]
  return <section className="empty-state" role="alert">
    <h1>{t.title}</h1>
    <div className="row centered"><button type="button" onClick={reset}>{t.action}</button>
      <Link href={pathFor(locale, '/products')}>{ui.catalog[locale]}</Link></div>
  </section>
}
