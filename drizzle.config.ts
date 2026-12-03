import { defineConfig } from 'drizzle-kit'

if (process.env.NODE_ENV !== 'production') {
  try { process.loadEnvFile('.env.local') } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error
  }
}

export default defineConfig({
  dialect: 'postgresql',
  schema: ['./server/db/schema.ts', './server/db/commerce-schema.ts'],
  out: './server/db/migrations',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
})
