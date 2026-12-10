'use client'

import Image from 'next/image'
import Link from 'next/link'
import AutoScroll from 'embla-carousel-auto-scroll'
import type { EmblaOptionsType } from 'embla-carousel'
import useEmblaCarousel from 'embla-carousel-react'
import { useCallback, useEffect, useMemo, useRef } from 'react'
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

export function departmentEmblaOptions(locale: Locale): EmblaOptionsType {
  return { align: 'start', axis: 'x', direction: locale === 'ar' ? 'rtl' : 'ltr', loop: true, slidesToScroll: 1 }
}

export function departmentAutoScrollOptions() {
  return { direction: 'forward' as const, speed: 0.8, playOnInit: false, stopOnInteraction: true, stopOnMouseEnter: false, stopOnFocusIn: false }
}

export function DepartmentCarousel({ departments, locale, heading, counts }: {
  departments: TaxonomyRecord[]; locale: Locale; heading: string; counts: Record<string, number>;
}) {
  const emblaOptions = useMemo(() => departmentEmblaOptions(locale), [locale])
  const autoScroll = useMemo(() => AutoScroll(departmentAutoScrollOptions()), [])
  const [emblaRef, emblaApi] = useEmblaCarousel(emblaOptions, [autoScroll])
  const stage = useRef<HTMLDivElement>(null)
  const pointerStart = useRef<{ x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const suppressClick = useRef(false)
  const resumeOnSettle = useRef(false)
  const canAutoPlay = useRef(false)

  const syncAutoScroll = useCallback(() => {
    if (!emblaApi) return
    const plugin = emblaApi.plugins().autoScroll
    if (!plugin) return
    if (canAutoPlay.current) plugin.play()
    else plugin.stop()
  }, [emblaApi])

  useEffect(() => {
    if (!emblaApi) return
    emblaApi.reInit(departmentEmblaOptions(locale))
    emblaApi.scrollTo(0, true)
    requestAnimationFrame(syncAutoScroll)
  }, [emblaApi, locale, syncAutoScroll])

  useEffect(() => {
    const root = stage.current
    if (!emblaApi || !root) return
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const state = { hover: false, focus: false, visible: false, tabVisible: !document.hidden, reduced: motionPreference.matches }
    const update = () => {
      canAutoPlay.current = !state.hover && !state.focus && state.visible && state.tabVisible && !state.reduced
      syncAutoScroll()
    }
    const observer = new IntersectionObserver(([entry]) => { state.visible = entry.isIntersecting; update() })
    observer.observe(root)
    const onMouseEnter = () => { state.hover = true; update() }
    const onMouseLeave = () => { state.hover = false; update() }
    const onFocusIn = (event: FocusEvent) => {
      state.focus = (event.target as HTMLElement).matches(':focus-visible')
      update()
    }
    const onFocusOut = () => requestAnimationFrame(() => {
      state.focus = root.contains(document.activeElement) && document.activeElement instanceof HTMLElement
        && document.activeElement.matches(':focus-visible')
      update()
    })
    const onVisibility = () => { state.tabVisible = !document.hidden; update() }
    const onMotionChange = () => { state.reduced = motionPreference.matches; update() }
    const onSettle = () => {
      if (!resumeOnSettle.current) return
      resumeOnSettle.current = false
      update()
    }
    root.addEventListener('mouseenter', onMouseEnter)
    root.addEventListener('mouseleave', onMouseLeave)
    root.addEventListener('focusin', onFocusIn)
    root.addEventListener('focusout', onFocusOut)
    document.addEventListener('visibilitychange', onVisibility)
    motionPreference.addEventListener('change', onMotionChange)
    emblaApi.on('settle', onSettle)
    update()
    return () => {
      observer.disconnect()
      root.removeEventListener('mouseenter', onMouseEnter)
      root.removeEventListener('mouseleave', onMouseLeave)
      root.removeEventListener('focusin', onFocusIn)
      root.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('visibilitychange', onVisibility)
      motionPreference.removeEventListener('change', onMotionChange)
      emblaApi.off('settle', onSettle)
      emblaApi.plugins().autoScroll?.stop()
    }
  }, [emblaApi, syncAutoScroll])

  const move = (direction: 'previous' | 'next') => {
    if (!emblaApi) return
    canAutoPlay.current = false
    emblaApi.plugins().autoScroll?.stop()
    resumeOnSettle.current = true
    if (direction === 'previous') emblaApi.scrollPrev()
    else emblaApi.scrollNext()
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    emblaApi?.plugins().autoScroll?.stop()
    pointerStart.current = { x: event.clientX, y: event.clientY }
    dragged.current = false
  }
  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = pointerStart.current
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) dragged.current = true
  }
  const handlePointerEnd = () => {
    if (dragged.current) {
      suppressClick.current = true
      resumeOnSettle.current = true
    } else {
      syncAutoScroll()
    }
    pointerStart.current = null
  }
  const handleClickCapture = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!suppressClick.current) return
    event.preventDefault()
    event.stopPropagation()
    suppressClick.current = false
  }

  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  const copy = (duplicate: boolean) => departments.map((department, index) => {
    const count = counts[department.code] ?? 0
    return <div className="department-slide" key={`${duplicate ? 'copy-' : ''}${department.code}`} aria-hidden={duplicate || undefined}>
      <Link className="department-card" data-department={department.code}
        href={pathFor(locale, '/departments/' + department.code)} dir={locale === 'ar' ? 'rtl' : 'ltr'}
        tabIndex={duplicate ? -1 : undefined} draggable={false}>
        <Image className="department-image" src={'/demo/' + department.code + '.webp'} alt="" width={640} height={420}
          sizes="(max-width: 32rem) 88vw, (max-width: 48rem) 82vw, (max-width: 80rem) 31vw, 24rem" loading={index < 3 ? 'eager' : 'lazy'} draggable={false} />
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
    </div>
  })

  return <div className="department-carousel">
    <div className="department-carousel-heading">
      <div><h2>{heading}</h2></div>
    </div>
    <div className="department-carousel-stage" ref={stage}>
      {departments.length > 1 && <div className="department-carousel-controls" aria-label={labels[locale].controls}>
        <button type="button" onClick={() => move('previous')} aria-label={labels[locale].previous}>
          <StoreIcon name={locale === 'ar' ? 'chevron-right' : 'chevron-left'} />
        </button>
        <button type="button" onClick={() => move('next')} aria-label={labels[locale].next}>
          <StoreIcon name={locale === 'ar' ? 'chevron-left' : 'chevron-right'} />
        </button>
      </div>}
      <div className="department-viewport" ref={emblaRef} dir={locale === 'ar' ? 'rtl' : 'ltr'}
        role="region" aria-roledescription="carousel" aria-label={heading}
        onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd} onClickCapture={handleClickCapture}>
        <div className="department-embla-container">
          {copy(false)}
          {copy(true)}
        </div>
      </div>
    </div>
  </div>
}
