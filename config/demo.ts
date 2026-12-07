import { createHash } from 'node:crypto'

export const demoBrandSlug = 'qawam-demo'
export const demoSkuPrefix = 'DEMO-'
export const neonFixture = 'neon-development-v1'
export const neonDemoSkuPrefix = 'DEMO-NEON-'

const development = () => process.env.NODE_ENV === 'development' && !process.env.VERCEL
const neonDemoEnvironmentAllowed = () => development() || (
  process.env.NODE_ENV === 'production' && Boolean(process.env.VERCEL) &&
  process.env.QAWAM_NEON_DEMO_VERCEL === '1'
)
export const demoPin = (value: string) => createHash('sha256').update(value).digest('hex')

export function loopbackDemoEnabled() {
  if (!development() || process.env.QAWAM_DEMO_CATALOG !== '1') return false
  const url = URL.parse(process.env.DATABASE_URL ?? '')
  return url?.protocol === 'postgresql:' && url.hostname === '127.0.0.1' &&
    /^\/qawam_demo_[a-z0-9_]+$/.test(url.pathname) && !url.search && !url.hash
}

export function neonDemoEnabled() {
  if (!neonDemoEnvironmentAllowed() || process.env.QAWAM_NEON_DEMO !== '1') return false
  const url = URL.parse(process.env.DATABASE_URL ?? '')
  if (!url || url.protocol !== 'postgresql:' || !url.hostname.endsWith('.neon.tech') || url.hash ||
      [...url.searchParams.keys()].some(key => !['sslmode', 'channel_binding'].includes(key))) return false
  return demoPin([url.hostname, url.port || '5432', url.pathname].join('|')) === process.env.QAWAM_NEON_DEMO_TARGET &&
    /^[a-f0-9]{64}$/.test(process.env.QAWAM_NEON_DEMO_BRANCH ?? '')
}

export const demoCatalogEnabled = () => loopbackDemoEnabled() || neonDemoEnabled()
export const neonDemoBrand = (brand?: string | null) => Boolean(brand?.startsWith(demoBrandSlug + '-'))
export const demoImagePath = (url: string) => /^\/demo\/(sports-supplements|skincare|hair-care|personal-care|health-wellness)\.webp$/.test(url)
