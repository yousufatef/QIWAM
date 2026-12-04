import type { NextConfig } from 'next'
import { loopbackDemoEnabled } from './config/demo'

const config: NextConfig = {
  ...(loopbackDemoEnabled() ? { distDir: '.qawam-qa/next-demo', devIndicators: false } : {}),
  async redirects() {
    return [{ source: '/en/:path*', destination: '/:path*', permanent: true }]
  },
}

export default config
