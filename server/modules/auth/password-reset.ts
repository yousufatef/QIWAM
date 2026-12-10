import { createHash, randomBytes } from 'node:crypto'
import { hash } from 'bcryptjs'
import { and, eq, gt, lt, sql } from 'drizzle-orm'
import { database } from '../../db'
import { adminPasswordResets, adminUsers, loginAttempts } from '../../db/schema'
import { CatalogError } from '../../shared/errors'
import { emailReadiness, emailRecipientAllowed, sendTransactionalEmail } from '../email/provider'

const resetMinutes = 30
const resetBucket = 'password-reset:'
const digest = (value: string) => createHash('sha256').update(value).digest('hex')

export function passwordResetPage(): URL | undefined {
  const configured = process.env.NEXT_PUBLIC_SITE_URL
  try {
    const url = new URL(configured || (process.env.NODE_ENV === 'development' ? 'http://localhost:3000' : ''))
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (url.username || url.password || (url.protocol !== 'https:' &&
      !(process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && loopback))) return
    return new URL('/admin/reset-password', url.origin)
  } catch { return }
}

export function passwordResetReady() {
  return emailReadiness() === 'ready' && !!passwordResetPage()
}

export async function requestPasswordReset(email: string, ip: string, locale: 'en' | 'ar') {
  const url = passwordResetPage()
  if (!url || emailReadiness() !== 'ready') return
  email = email.trim().toLowerCase()
  const emailBucket = resetBucket + digest(email)
  const ipBucket = resetBucket + digest(ip)
  const token = randomBytes(32).toString('base64url')
  const tokenHash = digest(token)
  const user = await database().transaction(async tx => {
    // Take locks in the same order for every request, including requests for unknown addresses.
    await tx.execute(sql`select pg_advisory_xact_lock(20261210, hashtext(${ipBucket}))`)
    await tx.execute(sql`select pg_advisory_xact_lock(20261211, hashtext(${emailBucket}))`)
    const now = new Date()
    const cutoff = new Date(now.getTime() - resetMinutes * 60_000)
    const recent = gt(loginAttempts.createdAt, cutoff)
    const [byIp, byEmail] = await Promise.all([
      tx.select({ id: loginAttempts.id }).from(loginAttempts).where(and(eq(loginAttempts.ip, ipBucket), recent)).limit(15),
      tx.select({ id: loginAttempts.id }).from(loginAttempts).where(and(eq(loginAttempts.email, emailBucket), recent)).limit(3),
    ])
    if (byIp.length === 15 || byEmail.length === 3) return
    await tx.delete(loginAttempts).where(and(sql`${loginAttempts.ip} like 'password-reset:%'`, lt(loginAttempts.createdAt, cutoff)))
    await tx.insert(loginAttempts).values({ email: emailBucket, ip: ipBucket })
    const [account] = await tx.select().from(adminUsers).where(eq(adminUsers.email, email)).for('update')
    if (!account?.active || !emailRecipientAllowed(account.email)) return
    const values = { tokenHash, tokenVersion: account.tokenVersion, expiresAt: new Date(now.getTime() + resetMinutes * 60_000) }
    await tx.insert(adminPasswordResets).values({ userId: account.id, ...values })
      .onConflictDoUpdate({ target: adminPasswordResets.userId, set: values })
    return account
  })
  if (!user) return
  url.searchParams.set('lang', locale)
  url.hash = token
  const arabic = locale === 'ar'
  const subject = arabic ? 'إعادة تعيين كلمة مرور قوام' : 'Reset your Qawam Admin password'
  const message = arabic
    ? 'استخدم الرابط لإعادة تعيين كلمة المرور خلال 30 دقيقة. إذا لم تطلب ذلك، يمكنك تجاهل الرسالة.'
    : 'Use this link to reset your password within 30 minutes. If you did not request a reset, you can ignore this email.'
  try {
    await sendTransactionalEmail({
      to: user.email, subject, text: `${message}\n\n${url.href}`,
      html: `<div dir="${arabic ? 'rtl' : 'ltr'}"><p>${message}</p><p><a href="${url.href}">${subject}</a></p></div>`,
      idempotencyKey: `admin-reset/${tokenHash}`,
    })
  } catch (error) {
    await database().delete(adminPasswordResets).where(eq(adminPasswordResets.tokenHash, tokenHash))
    throw error
  }
}

export async function resetAdminPassword(token: string, password: string) {
  const tokenHash = digest(token)
  const updated = await database().transaction(async tx => {
    const [request] = await tx.select({ userId: adminPasswordResets.userId }).from(adminPasswordResets)
      .where(eq(adminPasswordResets.tokenHash, tokenHash))
    if (!request) return false
    // Lock the account before checking the token again so issue and consume cannot race.
    const [user] = await tx.select().from(adminUsers).where(eq(adminUsers.id, request.userId)).for('update')
    if (!user?.active) return false
    const [claimed] = await tx.delete(adminPasswordResets).where(and(
      eq(adminPasswordResets.userId, user.id), eq(adminPasswordResets.tokenHash, tokenHash),
      eq(adminPasswordResets.tokenVersion, user.tokenVersion), gt(adminPasswordResets.expiresAt, new Date()),
    )).returning({ userId: adminPasswordResets.userId })
    if (!claimed) return false
    await tx.update(adminUsers).set({ passwordHash: await hash(password, 12), tokenVersion: user.tokenVersion + 1 })
      .where(eq(adminUsers.id, user.id))
    await tx.delete(loginAttempts).where(eq(loginAttempts.email, user.email))
    return true
  })
  if (!updated) throw new CatalogError(400, 'PASSWORD_RESET_INVALID')
}
