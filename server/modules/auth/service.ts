import { compare } from 'bcryptjs'
import { and, eq, gt, sql } from 'drizzle-orm'
import { SignJWT, jwtVerify } from 'jose'
import type { Actor } from '../../../lib/catalog/types'
import { database } from '../../db'
import { adminUsers, loginAttempts } from '../../db/schema'
import { CatalogError } from '../../shared/errors'

export const sessionSeconds = 12 * 60 * 60
const dummyPasswordHash = '$2b$12$0IHbaYczqYKxsNDDOFh7Je9SZ/rHhFNdNL.gtrjMyh4JeeJ53t.1q'

function secret() {
  const value = process.env.ADMIN_JWT_SECRET
  if (!value || value.length < 32) throw new Error('ADMIN_JWT_SECRET must contain at least 32 characters')
  return new TextEncoder().encode(value)
}

export async function login(email: string, password: string, ip: string) {
  email = email.trim().toLowerCase()
  const result = await database().transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(20261203, hashtext(${email + '|' + ip}))`)
    const recent = and(eq(loginAttempts.email, email), eq(loginAttempts.ip, ip),
      gt(loginAttempts.createdAt, new Date(Date.now() - 15 * 60 * 1000)))
    const attempts = await tx.select({ id: loginAttempts.id }).from(loginAttempts).where(recent).limit(5)
    if (attempts.length >= 5) return { blocked: true } as const
    const [user] = await tx.select().from(adminUsers).where(eq(adminUsers.email, email))
    const valid = await compare(password, user?.passwordHash ?? dummyPasswordHash)
    if (!user?.active || !valid) {
      await tx.insert(loginAttempts).values({ email, ip })
      return { blocked: false } as const
    }
    await tx.delete(loginAttempts).where(and(eq(loginAttempts.email, email), eq(loginAttempts.ip, ip)))
    return { user } as const
  })
  if (!result.user) throw new CatalogError(result.blocked ? 429 : 401, result.blocked ? 'LOGIN_RATE_LIMIT' : 'INVALID_LOGIN')
  return new SignJWT({ role: result.user.role, tv: result.user.tokenVersion }).setProtectedHeader({ alg: 'HS256' })
    .setSubject(result.user.id).setIssuedAt().setExpirationTime('12h').sign(secret())
}

export async function session(token?: string): Promise<Actor | undefined> {
  if (!token) return
  let verified
  try {
    verified = await jwtVerify(token, secret(), { algorithms: ['HS256'] })
  } catch {
    return
  }
  const id = verified.payload.sub
  if (!id || !/^[\da-f-]{36}$/i.test(id)) return
  const [user] = await database().select({ id: adminUsers.id, role: adminUsers.role, active: adminUsers.active, tokenVersion: adminUsers.tokenVersion })
    .from(adminUsers).where(eq(adminUsers.id, id))
  if (user?.active && verified.payload.tv === user.tokenVersion && (user.role === 'owner' || user.role === 'staff')) return { id: user.id, role: user.role }
}

export async function revokeSessions(actor: Actor) {
  await database().update(adminUsers).set({ tokenVersion: sql`${adminUsers.tokenVersion} + 1` }).where(eq(adminUsers.id, actor.id))
}

export async function adminProfile(id: string) {
  const [profile] = await database().select({
    name: adminUsers.name,
    email: adminUsers.email,
    role: adminUsers.role,
  }).from(adminUsers).where(eq(adminUsers.id, id)).limit(1)
  return profile
}
