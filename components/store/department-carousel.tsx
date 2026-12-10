'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRef } from 'react'
import { pathFor } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Locale, TaxonomyRecord } from '@/lib/catalog/types'
import { StoreIcon } from './icons'

const labels = {
  en: { previous: 'Previous departments', next: 'Next departments', explore: 'Explore department', eyebrow: 'QIWAM COLLECTIONS' },
  ar: { previous: 'الأقسام السابقة', next: 'الأقسام التالية', explore: 'استكشف القسم', eyebrow: 'مجموعات قوام' },
}

export function DepartmentCarousel({ departments, locale, heading }: { departments: TaxonomyRecord[]; locale: Locale; heading: string }) {
  const track = useRef<HTMLDivElement>(null)
  const move = (direction: -1 | 1) => {
    const element = track.current
    if (!element) return
    const card = element.querySelector<HTMLElement>('.department-card')
    if (!card) return
    const rtl = getComputedStyle(element).direction === 'rtl'
    element.scrollBy({ left: direction * card.offsetWidth * (rtl ? -1 : 1), behavior: 'smooth' })
  }
  const t = labels[locale]
  return <div className="department-carousel">
    <div className="department-carousel-heading">
      <div><span className="department-eyebrow">{t.eyebrow}</span><h2>{heading}</h2></div>
      <div className="department-carousel-controls" aria-label={locale === 'ar' ? 'التنقل بين الأقسام' : 'Department carousel controls'}>
        <button type="button" onClick={() => move(-1)} aria-label={t.previous}><StoreIcon name={locale === 'ar' ? 'chevron-right' : 'chevron-left'} /></button>
        <button type="button" onClick={() => move(1)} aria-label={t.next}><StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} /></button>
      </div>
    </div>
    <div className="department-track" ref={track}>
      {departments.map((department, index) => <Link className="department-card" key={department.code}
        data-department={department.code} href={pathFor(locale, '/departments/' + department.code)}>
        <Image className="department-image" src={'/demo/' + department.code + '.webp'} alt="" width={640} height={420}
          sizes="(max-width: 600px) 82vw, (max-width: 1000px) 48vw, 32vw" loading={index < 3 ? 'eager' : 'lazy'} />
        <span className="department-card-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <span className="department-caption"><span className="department-card-copy">
          <small>{t.explore}</small><strong>{localized(department.label, locale)}</strong></span>
          <span className="department-card-arrow"><StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} /></span>
        </span>
      </Link>)}
    </div>
  </div>
}
