'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useLayoutEffect, useRef } from 'react'
import { pathFor } from '@/lib/catalog/copy'
import { localized } from '@/lib/catalog/rules'
import type { Locale, TaxonomyRecord } from '@/lib/catalog/types'
import { StoreIcon } from './icons'

const labels = {
  en: { previous: 'Previous departments', next: 'Next departments', eyebrow: 'QIWAM COLLECTIONS', controls: 'Department carousel controls' },
  ar: { previous: 'الأقسام السابقة', next: 'الأقسام التالية', eyebrow: 'مجموعات قوام', controls: 'التنقل بين الأقسام' },
}

const descriptions: Record<string, { en: string; ar: string }> = {
  'sports-supplements': { en: 'Everyday essentials to support your training and recovery.', ar: 'أساسيات يومية تدعم تمارينك وتعافيك.' },
  skincare: { en: 'Thoughtful essentials for your daily skin care routine.', ar: 'أساسيات مختارة لروتين العناية ببشرتك كل يوم.' },
  'hair-care': { en: 'Daily care for softer, healthier-looking hair.', ar: 'عناية يومية لشعر أكثر نعومة وحيوية.' },
  'personal-care': { en: 'Feel-good essentials for comfort from head to toe.', ar: 'أساسيات تمنحك الراحة والعناية من الرأس إلى القدمين.' },
  'health-wellness': { en: 'Simple wellness essentials for your everyday routine.', ar: 'أساسيات للعافية ترافق روتينك اليومي.' },
}

export function DepartmentCarousel({ departments, locale, heading, counts }: {
  departments: TaxonomyRecord[]; locale: Locale; heading: string; counts: Record<string, number>;
}) {
  const track = useRef<HTMLDivElement>(null)
  const marquee = useRef<HTMLDivElement>(null)
  const firstGroup = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const target = marquee.current
    const group = firstGroup.current
    if (!target || !group || departments.length < 2) return

    const updateDuration = () => {
      // Keep the marquee near 30 pixels per second at every responsive size.
      target.style.setProperty('--department-marquee-duration', `${Math.max(32, group.scrollWidth / 30)}s`)
    }
    updateDuration()
    const observer = new ResizeObserver(updateDuration)
    observer.observe(group)
    return () => observer.disconnect()
  }, [departments.length])

  const move = (direction: -1 | 1) => {
    const trackElement = track.current
    const marqueeElement = marquee.current
    if (!trackElement || !marqueeElement) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const group = firstGroup.current
      const card = group?.querySelector<HTMLElement>('.department-card')
      const rtl = getComputedStyle(trackElement).direction === 'rtl'
      const gap = group ? Number.parseFloat(getComputedStyle(group).columnGap) || 16 : 16
      if (card) trackElement.scrollBy({ left: direction * (card.offsetWidth + gap) * (rtl ? -1 : 1), behavior: 'auto' })
      return
    }
    marqueeElement.style.animationDirection = direction < 0 ? 'reverse' : 'normal'
  }

  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const copy = (duplicate: boolean) => departments.map((department, index) => {
    const count = counts[department.code] ?? 0
    return <Link className="department-card" key={department.code}
      data-department={department.code} href={pathFor(locale, '/departments/' + department.code)}
      dir={locale === 'ar' ? 'rtl' : 'ltr'} tabIndex={duplicate ? -1 : undefined}>
      <Image className="department-image" src={'/demo/' + department.code + '.webp'} alt="" width={640} height={420}
        sizes="(max-width: 32rem) 88vw, (max-width: 48rem) 82vw, (max-width: 80rem) 31vw, 24rem" loading={index < 3 ? 'eager' : 'lazy'} />
      <span className="department-caption"><span className="department-card-copy">
        <strong>{localized(department.label, locale)}</strong>
        <span className="department-card-description">
          {localized(department.intro, locale) || descriptions[department.code]?.[locale]}
        </span>
        <span className="department-card-count">
          <bdi>{number.format(count)}</bdi> {locale === 'ar' ? 'منتج' : count === 1 ? 'product' : 'products'}
        </span></span>
        <span className="department-card-arrow"><StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} /></span>
      </span>
    </Link>
  })

  return <div className="department-carousel">
    <div className="department-carousel-heading">
      <div><span className="department-eyebrow">{labels[locale].eyebrow}</span><h2>{heading}</h2></div>
    </div>
    <div className="department-carousel-stage">
      {departments.length > 1 && <div className="department-carousel-controls" aria-label={labels[locale].controls}>
        <button type="button" onClick={() => move(-1)} aria-label={labels[locale].previous}>
          <StoreIcon name={locale === 'ar' ? 'chevron-right' : 'chevron-left'} />
        </button>
        <button type="button" onClick={() => move(1)} aria-label={labels[locale].next}>
          <StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} />
        </button>
      </div>}
      <div className="department-track" ref={track} role="region" aria-roledescription="carousel" aria-label={heading}>
        <div className="department-marquee" ref={marquee}>
          <div className="department-marquee-group" ref={firstGroup}>{copy(false)}</div>
          <div className="department-marquee-group" aria-hidden="true">{copy(true)}</div>
        </div>
      </div>
    </div>
  </div>
}
