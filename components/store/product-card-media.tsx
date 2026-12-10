'use client'

import NextImage from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { localized } from '@/lib/catalog/rules'
import type { Image, Locale } from '@/lib/catalog/types'

export function MediaFallback() {
  return <span className="media-fallback" aria-hidden="true"><span className="brand-mark"><i /><i /><i /></span></span>
}

export function ProductCardMedia({ href, title, department, locale, primary, secondary, eager }: {
  href: string; title: string; department: string; locale: Locale; primary?: Image; secondary?: Image; eager?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([])
  const [loadedAlternate, setLoadedAlternate] = useState('')
  const images = [primary, secondary].filter((image): image is Image => !!image && !failed.includes(image.url))
  const [first, next] = images
  const alternateReady = next && next.url === loadedAlternate
  return <Link className={'product-media' + (alternateReady ? ' product-media--alternate' : '')}
    href={href} aria-label={first ? undefined : title} data-department={department}>
    {!first && <MediaFallback />}
    {images.map((image, index) => <NextImage key={image.url}
      className={index ? 'product-image-secondary' : 'product-image-primary'}
      src={image.url} width={448} height={390} alt={localized(image.alt, locale) || title} unoptimized
      loading={eager && !index ? 'eager' : 'lazy'}
      onLoad={index ? () => setLoadedAlternate(image.url) : undefined}
      onError={() => setFailed(previous => [...previous, image.url])} />)}
  </Link>
}
