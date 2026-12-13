import { afterEach, describe, expect, it, vi } from 'vitest'
import { detectImageFormat, maxImageBytes, validateImageUpload } from '../server/modules/media/provider'
import { emailReadiness, emailRecipientAllowed } from '../server/modules/email/provider'
import { dispatchEmailOutbox } from '../server/modules/email/outbox'
import { orderEmail } from '../server/modules/email/templates'

afterEach(() => vi.unstubAllEnvs())

describe('media upload validation', () => {
  const validPng = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S2cAAAAASUVORK5CYII=', 'base64'))
  const validJpegEnvelope = Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])
  const validWebpEnvelope = Uint8Array.from([0x52, 0x49, 0x46, 0x46, 12, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x20, 0, 0, 0, 0])

  it('detects JPEG, PNG, and WebP content signatures', () => {
    expect(detectImageFormat(Uint8Array.from([0xff, 0xd8, 0xff, 0]))).toBe('jpg')
    expect(detectImageFormat(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('png')
    expect(detectImageFormat(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe('webp')
    expect(validateImageUpload(validJpegEnvelope, 'image/jpeg')).toBe('jpg')
    expect(validateImageUpload(validPng, 'image/png')).toBe('png')
    expect(validateImageUpload(validWebpEnvelope, 'image/webp')).toBe('webp')
  })

  it('rejects mismatched headers, unknown data, and files over the limit', () => {
    expect(() => validateImageUpload(validJpegEnvelope, 'image/png')).toThrow('MEDIA_INVALID_IMAGE')
    expect(() => validateImageUpload(Uint8Array.from([0xff, 0xd8, 0xff]), 'image/jpeg')).toThrow('MEDIA_INVALID_IMAGE')
    expect(() => validateImageUpload(Uint8Array.from([1, 2, 3]), 'image/jpeg')).toThrow('MEDIA_INVALID_IMAGE')
    expect(() => validateImageUpload(new Uint8Array(maxImageBytes + 1), 'image/jpeg')).toThrow('MEDIA_FILE_TOO_LARGE')
  })
})

describe('email readiness and templates', () => {
  it('keeps the shared order outbox inactive from Vercel Preview even with a configured sender', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('VERCEL', '1')
    vi.stubEnv('VERCEL_ENV', 'preview')
    vi.stubEnv('VERCEL_TARGET_ENV', 'preview')
    vi.stubEnv('EMAIL_ENABLED', 'true')
    vi.stubEnv('RESEND_API_KEY', 'test')
    vi.stubEnv('EMAIL_FROM', 'sender@example.com')
    vi.stubEnv('EMAIL_FROM_VERIFIED', 'true')
    expect(emailReadiness()).toBe('ready')
    expect(await dispatchEmailOutbox()).toMatchObject({ readiness: 'disabled', claimed: 0, sent: 0 })
  })
  it('keeps delivery disabled unless explicitly configured and restricts onboarding sender', () => {
    vi.stubEnv('EMAIL_ENABLED', 'false')
    expect(emailReadiness()).toBe('disabled')
    vi.stubEnv('EMAIL_ENABLED', 'true')
    vi.stubEnv('RESEND_API_KEY', '')
    vi.stubEnv('EMAIL_FROM', 'onboarding@resend.dev')
    expect(emailReadiness()).toBe('missing_credentials')
    vi.stubEnv('RESEND_API_KEY', 'test')
    vi.stubEnv('NODE_ENV', 'development')
    expect(emailReadiness()).toBe('ready')
    expect(emailRecipientAllowed('delivered@resend.dev')).toBe(true)
    expect(emailRecipientAllowed('customer@example.com')).toBe(false)
    vi.stubEnv('EMAIL_FROM', 'Qawam <onboarding@resend.dev>')
    expect(emailRecipientAllowed('customer@example.com')).toBe(false)
    vi.stubEnv('NODE_ENV', 'production')
    expect(emailReadiness()).toBe('sender_unverified')
  })

  it('renders escaped bilingual RTL/LTR content and status updates', () => {
    const order = {
      id: 'id', number: 'QW-123', idempotencyKey: 'key', status: 'pending' as const, locale: 'ar' as const,
      payment: 'cod' as const, customerName: '<Admin>', phone: '0100', email: 'test@example.com',
      zoneCode: 'cairo' as const, zoneName: { en: 'Cairo', ar: 'القاهرة' }, city: 'القاهرة', address: 'عنوان', landmark: null, notes: null,
      daysMin: 2, daysMax: 4, subtotal: 100, discount: 0, deliveryFee: 10, total: 110,
      promoCode: null, courier: null, courierReference: null, fulfillmentNote: null,
      createdAt: new Date(), updatedAt: new Date(),
    }
    const items = [{ sku: 'SKU', title: { en: 'Product', ar: '<منتج>' }, option: { en: 'Default', ar: 'افتراضي' }, unitPrice: 100, qty: 1 }]
    const ar = orderEmail({ kind: 'order_customer', order, items })
    const en = orderEmail({ kind: 'status_customer', status: 'shipped', order: { ...order, locale: 'en' }, items })
    const ownerEn = orderEmail({ kind: 'order_owner', order: { ...order, locale: 'en' }, items })
    expect(ar.html).toContain('dir="rtl"')
    expect(ar.html).toContain('&lt;منتج&gt;')
    expect(ar.html).not.toContain('<منتج>')
    expect(en.html).toContain('dir="ltr"')
    expect(en.text).toContain('Shipped')
    expect(en.text).toContain('Thank you for choosing Qiwam.')
    expect(ownerEn.subject).toContain('New Qiwam order')
  })
})
