import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const indexable = process.env.NEXT_PUBLIC_INDEXABLE === 'true'
  return { rules: { userAgent: '*', disallow: indexable
    ? ['/admin', '/api', '/compare', '/ar/compare', '/checkout', '/ar/checkout', '/track', '/ar/track'] : '/' } }
}
