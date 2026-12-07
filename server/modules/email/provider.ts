import { Resend } from 'resend'
import { CatalogError } from '../../shared/errors'

export type EmailReadiness = 'disabled' | 'missing_credentials' | 'sender_unverified' | 'ready'

function sender(): string | undefined {
  return process.env.EMAIL_FROM || process.env.MAIL_FROM || undefined
}

function senderAddress(): string {
  const value = sender() ?? ''
  return (value.match(/<([^<>]+)>/)?.[1] ?? value).trim().toLowerCase()
}

export function emailReadiness(): EmailReadiness {
  if (process.env.EMAIL_ENABLED !== 'true') return 'disabled'
  if (!process.env.RESEND_API_KEY || !sender()) return 'missing_credentials'
  if (process.env.NODE_ENV === 'production' &&
      (process.env.EMAIL_FROM_VERIFIED !== 'true' || senderAddress().endsWith('@resend.dev'))) return 'sender_unverified'
  return 'ready'
}

export function emailRecipientAllowed(to: string): boolean {
  if (senderAddress().endsWith('@resend.dev')) return to.trim().toLowerCase() === 'delivered@resend.dev'
  return true
}

export async function sendTransactionalEmail(input: { to: string; subject: string; html: string; text: string; idempotencyKey: string }) {
  if (emailReadiness() !== 'ready') throw new CatalogError(503, 'EMAIL_NOT_CONFIGURED')
  if (!emailRecipientAllowed(input.to)) throw new CatalogError(403, 'TEST_SENDER_RECIPIENT_RESTRICTED')
  try {
    const resend = new Resend(process.env.RESEND_API_KEY)
    const { data, error } = await resend.emails.send({
      from: sender()!, to: input.to, subject: input.subject, html: input.html, text: input.text,
    }, { idempotencyKey: input.idempotencyKey })
    if (error || !data) {
      const safeCode = error?.name === 'validation_error' ? 'PROVIDER_REJECTED' : 'PROVIDER_ERROR'
      throw new CatalogError(502, safeCode)
    }
    return data.id
  } catch (error) {
    if (error instanceof CatalogError) throw error
    console.error('Resend delivery failed', error instanceof Error ? error.name : 'ProviderError')
    throw new CatalogError(502, 'PROVIDER_ERROR')
  }
}
