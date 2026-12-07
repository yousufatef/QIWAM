import { sql } from 'drizzle-orm'
import { database } from '../../db'

type Db = ReturnType<typeof database>
export type Transaction = Parameters<Parameters<Db['transaction']>[0]>[0]

export async function lockCatalog(tx: Transaction) {
  await tx.execute(sql`select pg_advisory_xact_lock(20261203, 1)`)
}
