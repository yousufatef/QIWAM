import { createHash } from 'node:crypto'

export const demoBrandSlug = 'qawam-demo'
export const demoSkuPrefix = 'DEMO-'
export const neonFixture = 'neon-development-v1'
export const neonDemoSkuPrefix = 'DEMO-NEON-'
export const demoSku = (sku: string) => sku.trim().toUpperCase().startsWith(demoSkuPrefix)
const checkoutProjectId = 'prj_0OCuUOXPagYy05QSAlnkpnqbmuiV'

const development = () => process.env.NODE_ENV === 'development' && !process.env.VERCEL
const neonDemoEnvironmentAllowed = () => development() || (
  process.env.NODE_ENV === 'production' && Boolean(process.env.VERCEL) &&
  process.env.QAWAM_NEON_DEMO_VERCEL === '1'
)
export const demoPin = (value: string) => createHash('sha256').update(value).digest('hex')
export const vercelPreview = () => process.env.NODE_ENV === 'production' && process.env.VERCEL === '1' &&
  process.env.VERCEL_ENV === 'preview' && (!process.env.VERCEL_TARGET_ENV || process.env.VERCEL_TARGET_ENV === 'preview')

export function loopbackDemoEnabled() {
  if (!development() || process.env.QAWAM_DEMO_CATALOG !== '1') return false
  const url = URL.parse(process.env.DATABASE_URL ?? '')
  return url?.protocol === 'postgresql:' && url.hostname === '127.0.0.1' &&
    /^\/qawam_demo_[a-z0-9_]+$/.test(url.pathname) && !url.search && !url.hash
}

function pinnedNeonDatabase() {
  const url = URL.parse(process.env.DATABASE_URL ?? '')
  if (!url || url.protocol !== 'postgresql:' || !url.hostname.endsWith('.neon.tech') || url.hash ||
      [...url.searchParams.keys()].some(key => !['sslmode', 'channel_binding'].includes(key))) return
  if (demoPin([url.hostname, url.port || '5432', url.pathname].join('|')) === process.env.QAWAM_NEON_DEMO_TARGET &&
    /^[a-f0-9]{64}$/.test(process.env.QAWAM_NEON_DEMO_BRANCH ?? '')) return url
}

export function neonDemoEnabled() {
  return neonDemoEnvironmentAllowed() && process.env.QAWAM_NEON_DEMO === '1' && Boolean(pinnedNeonDatabase())
}

export const previewOrdersRequested = () => vercelPreview() && process.env.QAWAM_PREVIEW_ORDERS === '1'
export const previewOrdersEnabled = () => previewOrdersRequested() && neonDemoEnabled() &&
  URL.parse(process.env.DATABASE_URL ?? '')?.pathname === '/neondb'
export const productionCheckout = () => process.env.NODE_ENV === 'production' && !vercelPreview()
export const productionOrdersEnabled = () => productionCheckout() && process.env.VERCEL === '1' &&
  process.env.VERCEL_PROJECT_ID === checkoutProjectId &&
  process.env.VERCEL_ENV === 'production' && (!process.env.VERCEL_TARGET_ENV || process.env.VERCEL_TARGET_ENV === 'production') &&
  process.env.QAWAM_COD_ENABLED === '1' && process.env.QAWAM_NEON_DEMO !== '1' &&
  process.env.QAWAM_NEON_DEMO_VERCEL !== '1' && pinnedNeonDatabase()?.pathname === '/neondb'
export const orderPlacementQuoteOnly = () => ((neonDemoEnabled() || previewOrdersRequested()) && !previewOrdersEnabled()) ||
  (productionCheckout() && !productionOrdersEnabled())

export const demoCatalogEnabled = () => loopbackDemoEnabled() || neonDemoEnabled()
export const neonDemoBrand = (brand?: string | null) => Boolean(brand?.startsWith(demoBrandSlug + '-'))
export { demoImagePath } from '../lib/media/constants.ts'
