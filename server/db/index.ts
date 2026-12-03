import { attachDatabasePool } from '@vercel/functions'
import { drizzle } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as catalogSchema from './schema'
import * as commerceSchema from './commerce-schema'

const schema = { ...catalogSchema, ...commerceSchema }

let connection: ReturnType<typeof drizzle<typeof schema>> | undefined

export function database() {
  if (!connection) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL is required')
    const pool = new Pool({ connectionString })
    if (process.env.VERCEL) attachDatabasePool(pool)
    connection = drizzle(pool, { schema })
  }
  return connection
}
