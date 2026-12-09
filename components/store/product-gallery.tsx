'use client'

import Image from 'next/image'
import { useRef, useState } from 'react'
import { Button } from '@/components/shared/button'
import { localized } from '@/lib/catalog/rules'
import type { Image as ProductImage, Locale } from '@/lib/catalog/types'
import { MediaFallback } from './product-card-media'
import { IconAction } from './icons'

const copy = {
  en: { gallery: 'Product gallery', open: 'Enlarge product image', next: 'Next image', previous: 'Previous image', close: 'Close gallery' },
  ar: { gallery: 'صور المنتج', open: 'كبّر صورة المنتج', next: 'الصورة التالية', previous: 'الصورة السابقة', close: 'أغلق الصور' },
}

export function ProductGallery({ images, locale, department }: { images: ProductImage[]; locale: Locale; department: string }) {
  const [selected, setSelected] = useState(0)
  const dialog = useRef<HTMLDialogElement>(null)
  const t = copy[locale]
  if (!images.length) return <div className="product-hero-media" data-department={department}><MediaFallback /></div>
  const image = images[selected] ?? images[0]
  const picture = (width: number, height: number, loading?: 'lazy' | 'eager') => <Image src={image.url} width={width} height={height}
    alt={localized(image.alt, locale)} loading={loading} unoptimized />
  return <section className="gallery" aria-label={t.gallery}>
    <Button type="button" className="product-hero-media gallery-trigger" data-department={department} aria-label={t.open}
      onClick={() => dialog.current?.showModal()}>{picture(680, 640, 'eager')}</Button>
    {images.length > 1 && <nav className="gallery-thumbnails" aria-label={t.gallery}>
      {images.map((item, index) => <Button type="button" className="secondary" key={item.url + index}
        aria-pressed={index === selected} aria-label={localized(item.alt, locale) || t.gallery + ' ' + (index + 1)}
        onClick={() => setSelected(index)}><Image src={item.url} width={78} height={68} alt="" unoptimized /></Button>)}
    </nav>}
    <dialog ref={dialog} aria-label={t.gallery} className="image-dialog" onClick={event => {
      if (event.target === event.currentTarget) dialog.current?.close()
    }}>
      <div className="stack"><div className="row gallery-controls">
        <IconAction icon="close" label={t.close} onClick={() => dialog.current?.close()} />
        {images.length > 1 && <>
          <IconAction icon={locale === 'ar' ? 'chevron-right' : 'chevron-left'} label={t.previous}
            onClick={() => setSelected((selected + images.length - 1) % images.length)} />
          <IconAction icon={locale === 'ar' ? 'chevron-left' : 'chevron-right'} label={t.next}
            onClick={() => setSelected((selected + 1) % images.length)} />
        </>}
      </div>{picture(1000, 850)}</div>
    </dialog>
  </section>
}
