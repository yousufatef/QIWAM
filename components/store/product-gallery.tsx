'use client'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/shared/button'
import { localized } from '@/lib/catalog/rules'
import type { Image as ProductImage, Locale } from '@/lib/catalog/types'
import { ImagePlaceholder, StoreImage } from './store-image'
import { IconAction, StoreIcon } from './icons'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'

const copy = {
  en: { gallery: 'Product gallery', open: 'Enlarge product image', next: 'Next image', previous: 'Previous image', close: 'Close gallery' },
  ar: { gallery: 'صور المنتج', open: 'كبّر صورة المنتج', next: 'الصورة التالية', previous: 'الصورة السابقة', close: 'أغلق الصور' },
}

export function ProductGallery({ images, locale, department }: { images: ProductImage[]; locale: Locale; department: string }) {
  const [selected, setSelected] = useState(0)
  const [failed, setFailed] = useState<string[]>([])
  const dialog = useRef<HTMLDialogElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const thumbnails = useRef<HTMLElement>(null)
  const t = copy[locale]
  useEffect(() => {
    const strip = thumbnails.current
    const active = strip?.querySelector('[aria-pressed="true"]')
    if (!strip || !active) return
    const bounds = strip.getBoundingClientRect()
    const tile = active.getBoundingClientRect()
    if (tile.left < bounds.left || tile.right > bounds.right) {
      strip.scrollBy({ left: tile.left < bounds.left ? tile.left - bounds.left : tile.right - bounds.right })
    }
  }, [selected])
  if (!images.length) return <div className="product-hero-media" data-department={department}><ImagePlaceholder /></div>
  const image = images[selected] ?? images[0]
  const picture = (width: number, height: number) => failed.includes(image.url) ? <ImagePlaceholder /> :
    <StoreImage key={image.url} src={image.url} width={width} height={height} alt={localized(image.alt, locale)} loading="eager"
      unoptimized onError={() => setFailed(previous => previous.includes(image.url) ? previous : [...previous, image.url])} />
  const move = (step: number) => setSelected(index => (index + step + images.length) % images.length)
  const previous = locale === 'ar' ? 'chevron-right' : 'chevron-left'
  const next = locale === 'ar' ? 'chevron-left' : 'chevron-right'
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  return <section className="gallery" aria-label={t.gallery}>
    <div className="gallery-stage">
      <Button ref={trigger} type="button" className="product-hero-media gallery-trigger" data-department={department} aria-label={t.open}
        aria-haspopup="dialog" onClick={() => showAnimatedDialog(dialog.current)}>{picture(680, 640)}
        <span className="gallery-zoom"><StoreIcon name="search" /></span>
      </Button>
      {images.length > 1 && <>
        <IconAction icon={previous} label={t.previous} className="gallery-prev" onClick={() => move(-1)} />
        <IconAction icon={next} label={t.next} className="gallery-next" onClick={() => move(1)} />
        <span className="gallery-counter" role="status"><bdi>{number.format(selected + 1)} / {number.format(images.length)}</bdi></span>
      </>}
    </div>
    {images.length > 1 && <nav ref={thumbnails} className="gallery-thumbnails" aria-label={t.gallery}>
      {images.map((item, index) => <Button type="button" className="secondary" key={item.url + index}
        aria-pressed={index === selected} aria-label={t.gallery + ' ' + number.format(index + 1) + ' · ' + localized(item.alt, locale)}
        onClick={() => setSelected(index)}>{failed.includes(item.url) ? <StoreIcon name="search" /> :
          <StoreImage src={item.url} width={78} height={68} alt="" unoptimized
            onError={() => setFailed(previous => previous.includes(item.url) ? previous : [...previous, item.url])} />}</Button>)}
    </nav>}
    <dialog ref={dialog} aria-label={t.gallery} className="image-dialog"
      onClose={() => trigger.current?.focus({ preventScroll: true })}
      onKeyDown={event => {
        if (images.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
        event.preventDefault()
        move(event.key === (locale === 'ar' ? 'ArrowLeft' : 'ArrowRight') ? 1 : -1)
      }} onClick={event => {
      if (event.target === event.currentTarget) void closeAnimatedDialog(dialog.current)
    }}>
      <div className="stack"><div className="row gallery-controls">
        <IconAction icon="close" label={t.close} onClick={() => { void closeAnimatedDialog(dialog.current) }} />
        {images.length > 1 && <>
          <IconAction icon={previous} label={t.previous} onClick={() => move(-1)} />
          <IconAction icon={next} label={t.next} onClick={() => move(1)} />
        </>}
      </div><div className="gallery-dialog-picture">{picture(1000, 850)}</div></div>
    </dialog>
  </section>
}
