import type { MetadataRoute } from 'next'
import { demoCatalogEnabled } from '@/config/demo'

export default function robots(): MetadataRoute.Robots {
  const indexable = !demoCatalogEnabled() && process.env.NEXT_PUBLIC_INDEXABLE === 'true'
  return { rules: { userAgent: '*', disallow: indexable
    ? ['/admin', '/api', '/compare', '/ar/compare', '/checkout', '/ar/checkout', '/track', '/ar/track'] : '/' } }
}
