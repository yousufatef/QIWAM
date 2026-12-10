import { ImagePlaceholder, StoreImage } from './store-image'

export function CompareThumbnail({ src, size = 'small' }: { src?: string; size?: 'small' | 'large' }) {
  return <span className={'compare-thumbnail' + (size === 'large' ? ' compare-thumbnail--large' : '')} aria-hidden="true">
    {src ? <StoreImage src={src} width={size === 'large' ? 192 : 64} height={size === 'large' ? 192 : 64} alt=""
      loading={size === 'large' ? 'eager' : 'lazy'} unoptimized /> :
      <ImagePlaceholder />}
  </span>
}
