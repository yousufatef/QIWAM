import { createHash, randomBytes } from 'node:crypto'
import { hash } from 'bcryptjs'
import { eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { SITE } from '../config/site'
import { database } from '../server/db'
import { adminPasswordResets, adminUsers } from '../server/db/schema'
import app from '../server/app'
import { login, session } from '../server/modules/auth/service'
import { passwordResetPage } from '../server/modules/auth/password-reset'

const { messages, jobs } = vi.hoisted(() => ({
  messages: [] as { to: string; text: string }[],
  jobs: [] as (() => Promise<void>)[],
}))
vi.mock('../server/modules/email/provider', () => ({
  emailReadiness: () => 'ready',
  emailRecipientAllowed: () => true,
  sendTransactionalEmail: async (mail: { to: string; text: string }) => { messages.push(mail); return 'simulated' },
}))
vi.mock('next/server', () => ({ after: (job: () => Promise<void>) => jobs.push(job) }))

const url = process.env.QAWAM_AUTH_TEST_DATABASE_URL
if (url) {
  const target = new URL(url)
  if (target.protocol !== 'postgresql:' || target.hostname !== '127.0.0.1' || !target.pathname.startsWith('/qawam_auth_')) {
    throw new Error('Password recovery tests require a disposable loopback qawam_auth_ database')
  }
  process.env.DATABASE_URL = url
  process.env.ADMIN_JWT_SECRET = randomBytes(32).toString('hex')
  process.env.NEXT_PUBLIC_SITE_URL = 'https://qawam.example.test'
}

function api(path: string, body: object) {
  return app.request('/api/admin/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-requested-with': SITE.csrfValue },
    body: JSON.stringify(body),
  })
}

describe.skipIf(!url)('password recovery API with PostgreSQL and captured email', () => {
  const email = 'owner-' + randomBytes(6).toString('hex') + '@example.test'
  const oldPassword = 'old-password-fixture'
  const newPassword = 'new-password-fixture'
  let userId: string

  beforeAll(async () => {
    const [user] = await database().insert(adminUsers).values({
      email, name: 'Reset test', role: 'owner', passwordHash: await hash(oldPassword, 4),
    }).returning({ id: adminUsers.id })
    userId = user.id
  })

  async function issue() {
    const response = await api('forgot-password', { email, locale: 'ar' })
    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ ok: true })
    await jobs.shift()?.()
    const mail = messages.at(-1)
    expect(mail?.to).toBe(email)
    const link = new URL(mail!.text.split('\n\n').at(-1)!)
    expect(link.origin + link.pathname).toBe(passwordResetPage()?.href)
    expect(link.search).toBe('?lang=ar')
    return link.hash.slice(1)
  }

  it('uses indistinguishable request responses, stores only a digest, and consumes exactly once', async () => {
    const priorSession = await login(email, oldPassword, 'local')
    expect(await session(priorSession)).toMatchObject({ id: userId })
    const missing = await api('forgot-password', { email: 'missing@example.test', locale: 'ar' })
    expect(missing.status).toBe(202)
    expect(await missing.json()).toEqual({ ok: true })
    await jobs.shift()?.()
    expect(messages).toHaveLength(0)

    const expired = await issue()
    const [stored] = await database().select().from(adminPasswordResets).where(eq(adminPasswordResets.userId, userId))
    expect(stored.tokenHash).toBe(createHash('sha256').update(expired).digest('hex'))
    await database().update(adminPasswordResets).set({ expiresAt: new Date(0) }).where(eq(adminPasswordResets.userId, userId))
    const invalid = await api('reset-password', { token: expired, password: newPassword })
    expect(invalid.status).toBe(400)
    expect(await invalid.json()).toMatchObject({ error: { code: 'PASSWORD_RESET_INVALID' } })

    const token = await issue()
    const responses = await Promise.all([1, 2].map(() => api('reset-password', { token, password: newPassword })))
    expect(responses.map(response => response.status).sort()).toEqual([200, 400])
    expect(await session(priorSession)).toBeUndefined()
    await expect(login(email, oldPassword, 'local')).rejects.toThrow('INVALID_LOGIN')
    expect(await session(await login(email, newPassword, 'local'))).toMatchObject({ id: userId })
  }, 15_000)
})
