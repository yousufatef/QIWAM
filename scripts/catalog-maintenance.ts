import { createInterface } from 'node:readline/promises'
import { Pool, type PoolClient } from 'pg'

export class CatalogMaintenanceError extends Error {}

export async function connectCatalogMaintenance() {
  try {
    process.loadEnvFile('.env.local')
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error
  }

  const connectionString = process.env.DATABASE_URL
  if (!connectionString) throw new CatalogMaintenanceError('DATABASE_URL is required')

  let host: string
  try {
    const url = new URL(connectionString)
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Unsupported protocol')
    host = url.hostname
  } catch {
    throw new CatalogMaintenanceError('DATABASE_URL must be a valid PostgreSQL connection URL')
  }

  const pool = new Pool({ connectionString, connectionTimeoutMillis: 12000 })
  let client: PoolClient | undefined
  try {
    client = await pool.connect()
    const { rows: [identity] } = await client.query<{ database: string; schema: string }>(
      'select current_database() as database, current_schema() as schema',
    )
    if (identity.schema !== 'public') {
      throw new CatalogMaintenanceError(`Expected the public schema, connected to ${identity.schema ?? 'no schema'}`)
    }
    console.log(`Connected database: host=${host}; database=${identity.database}; schema=${identity.schema}`)
    return { pool, client, database: identity.database }
  } catch (error) {
    client?.release()
    await pool.end()
    throw error
  }
}

export async function confirmCatalogAction(action: string) {
  const readline = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await readline.question(`Type "${action}" to continue: `)).trim() === action
  } finally {
    readline.close()
  }
}

export async function requireCatalogTables(client: PoolClient, names: string[]) {
  const { rows } = await client.query<{ name: string; present: boolean }>(
    `select name, to_regclass('public.' || name) is not null as present
      from unnest($1::text[]) as tables(name)`,
    [names],
  )
  const missing = rows.filter(row => !row.present).map(row => row.name)
  if (missing.length) {
    throw new CatalogMaintenanceError('Required catalog tables are missing; apply the project migrations first: ' + missing.join(', '))
  }
}
