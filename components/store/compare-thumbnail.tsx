import Image from 'next/image'

export function CompareThumbnail({ src }: { src?: string }) {
  return <span className="compare-thumbnail" aria-hidden="true">
    {src ? <Image src={src} width={64} height={64} alt="" unoptimized /> :
      <span className="brand-mark"><i /><i /><i /></span>}
  </span>
}
