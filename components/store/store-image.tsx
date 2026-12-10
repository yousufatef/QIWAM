'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'
import { Skeleton } from './loading-state'

export function ImagePlaceholder({ loading = false }: { loading?: boolean }) {
  return loading ? <Skeleton className="store-image-placeholder" /> :
    <span className="media-fallback" aria-hidden="true"><span className="brand-mark"><i /><i /><i /></span></span>
}

export function StoreImage({ showPlaceholder = true, alt, onLoad, onError, ...props }: ImageProps & { showPlaceholder?: boolean }) {
  const [state, setState] = useState<{ src: ImageProps['src']; failed: boolean }>()
  if (state?.src === props.src && state.failed) {
    return <>{alt && <span className="visually-hidden">{alt}</span>}<ImagePlaceholder /></>
  }
  return <>
    {showPlaceholder && state?.src !== props.src && <ImagePlaceholder loading />}
    <Image {...props} alt={alt} onLoad={event => {
      setState({ src: props.src, failed: false })
      onLoad?.(event)
    }} onError={event => {
      setState({ src: props.src, failed: true })
      onError?.(event)
    }} />
  </>
}
