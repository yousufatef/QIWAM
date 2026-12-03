import { stdin, stdout } from 'node:process'
import { emitKeypressEvents } from 'node:readline'
import { hash } from 'bcryptjs'
import { Pool } from 'pg'

class InputError extends Error {}

async function passwordFromStdin(): Promise<string> {
  if (!stdin.isTTY) {
    stdin.setEncoding('utf8')
    let input = ''
    for await (const chunk of stdin) input += chunk
    return input.replace(/\r?\n$/, '')
  }
  stdout.write('Password: ')
  emitKeypressEvents(stdin)
  stdin.setRawMode(true)
  stdin.resume()
  return new Promise((resolve, reject) => {
    let input = ''
    function finish(cancelled: boolean) {
      stdin.off('keypress', keypress)
      stdin.setRawMode(false)
      stdin.pause()
      stdout.write('\n')
      if (cancelled) reject(new InputError('Cancelled'))
      else resolve(input)
    }
    function keypress(character: string | undefined, key: { name: string; ctrl?: boolean; meta?: boolean }) {
      if (key.ctrl && key.name === 'c') finish(true)
      else if (key.name === 'return' || key.name === 'enter') finish(false)
      else if (key.name === 'backspace') input = input.slice(0, -1)
      else if (character && !key.ctrl && !key.meta) input += character
    }
    stdin.on('keypress', keypress)
  })
}

async function main() {
  try { process.loadEnvFile('.env.local') } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ENOENT') throw error
  }
  const args = process.argv.slice(2)
  const setOwnerPassword = args[0] === '--set-owner-password'
  const [emailInput, name, role = 'owner'] = setOwnerPassword ? args.slice(1) : args
  if (!emailInput || (setOwnerPassword ? args.length !== 2 : !name || !['owner', 'staff'].includes(role))) {
    throw new InputError('Usage: npm run db:create-admin -- email name owner|staff, or npm run db:set-owner-password -- email')
  }
  const email = emailInput.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new InputError('Enter a valid email address')
  if (!process.env.DATABASE_URL) throw new InputError('DATABASE_URL is required')
  const password = await passwordFromStdin()
  if (password.length < 12 || Buffer.byteLength(password) > 72) throw new InputError('Use at least 12 characters and no more than 72 UTF-8 bytes')
  const passwordHash = await hash(password, 12)
  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  try {
    const client = await pool.connect()
    try {
      await client.query('begin')
      await client.query('select pg_advisory_xact_lock(20261203, 2)')
      if (setOwnerPassword) {
        const { rowCount } = await client.query(
          "update admin_users set password_hash = $2, token_version = token_version + 1 where email = $1 and role = 'owner' and active",
          [email, passwordHash],
        )
        if (rowCount !== 1) throw new InputError('An active owner did not match that email')
        await client.query('delete from login_attempts where email = $1', [email])
      } else {
        const { rowCount } = await client.query('select id from admin_users limit 1')
        if (!rowCount && role !== 'owner') throw new InputError('Create an owner before creating staff accounts')
        await client.query('insert into admin_users (email, name, password_hash, role) values ($1, $2, $3, $4)', [email, name, passwordHash, role])
      }
      await client.query('commit')
    } catch (error) {
      await client.query('rollback')
      throw error
    } finally { client.release() }
    stdout.write(setOwnerPassword ? 'Owner password updated and previous sessions revoked.\n' : 'Admin created.\n')
  } finally { await pool.end() }
}

main().catch((error: unknown) => {
  const duplicate = error instanceof Error && 'code' in error && error.code === '23505'
  process.stderr.write((error instanceof InputError ? error.message : duplicate ? 'An admin with that email already exists' : 'Admin operation failed. Check the Preview database configuration and permissions.') + '\n')
  process.exitCode = 1
})
