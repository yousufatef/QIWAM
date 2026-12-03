import type { NextConfig } from 'next'

const config: NextConfig = {
  async redirects() {
    return [{ source: '/en/:path*', destination: '/:path*', permanent: true }]
  },
}

export default config
