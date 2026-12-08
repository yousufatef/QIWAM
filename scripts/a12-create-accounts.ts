import { hash } from 'bcryptjs'
import { Pool } from 'pg'

const rawUrl = process.env.A12_DB_URL
const ownerPassword = process.env.A12_OWNER_PASSWORD
const staffPassword = process.env.A12_STAFF_PASSWORD
if (!rawUrl || !ownerPassword || !staffPassword) throw new Error('A12 isolated database URL and generated credentials are required.')
const url = new URL(rawUrl)
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || !['/qawam_demo_a12acceptance', '/qawam_demo_c4acceptance'].includes(url.pathname) ||
    url.search || url.hash || url.username !== 'postgres') {
  throw new Error('Refusing to create test accounts outside the dedicated loopback A12 database.')
}
for (const password of [ownerPassword, staffPassword]) {
  if (password.length < 12 || Buffer.byteLength(password) > 72) throw new Error('A generated test password has an invalid length.')
}

const pool = new Pool({ connectionString: rawUrl, connectionTimeoutMillis: 3000 })
try {
  const ownerHash = await hash(ownerPassword, 12)
  const staffHash = await hash(staffPassword, 12)
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query('select pg_advisory_xact_lock(20261208, 12)')
    await client.query('insert into admin_users (email, name, password_hash, role) values ($1,$2,$3,$4)',
    ['owner-a12@example.test', 'A12 Isolated Owner', ownerHash, 'owner'])
    await client.query('insert into admin_users (email, name, password_hash, role) values ($1,$2,$3,$4)',
    ['staff-a12@example.test', 'A12 Isolated Staff', staffHash, 'staff'])
    await client.query('commit')
    process.stdout.write('Created synthetic Owner and Staff accounts in the isolated A12 database.\n')
  } catch (error) {
    await client.query('rollback').catch(() => {})
    throw error
  } finally {
    client.release()
  }
} catch (error) {
  throw error
} finally {
  await pool.end()
}
