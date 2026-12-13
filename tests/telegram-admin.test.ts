import { afterEach, describe, expect, it, vi } from 'vitest'
import { notifyAdminTelegram } from '../server/modules/notifications/telegram-admin'
import type { commerceOrders } from '../server/db/commerce-schema'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const order = (overrides: Partial<typeof commerceOrders.$inferSelect> = {}) => ({
  id: 'order-id',
  number: 'QW-0123456789ABCDEF',
  idempotencyKey: 'key',
  status: 'pending' as const,
  locale: 'ar' as const,
  payment: 'cod' as const,
  customerName: 'Customer',
  phone: '+201012345678',
  email: null,
  zoneCode: 'cairo' as const,
  zoneName: { en: 'Cairo', ar: 'القاهرة' },
  city: 'Cairo',
  address: 'Street 1',
  landmark: null,
  notes: null,
  daysMin: 2,
  daysMax: 4,
  subtotal: 100,
  discount: 0,
  deliveryFee: 0,
  total: 100,
  promoCode: null,
  courier: null,
  courierReference: null,
  fulfillmentNote: '',
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
})

function configureTelegram() {
  vi.stubEnv('TELEGRAM_BOT_TOKEN', 'test-token')
  vi.stubEnv('TELEGRAM_ADMIN_CHAT_ID', 'admin-chat')
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://shop.example.test')
}

function postedMessage(fetchMock: ReturnType<typeof vi.fn>) {
  return JSON.parse(fetchMock.mock.calls[0][1].body as string) as { text: string; parse_mode: string }
}

describe('admin Telegram notifications', () => {
  it('sends an escaped HTML order message with a de-duplicated address', async () => {
    configureTelegram()
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    vi.stubGlobal('fetch', fetchMock)

    await notifyAdminTelegram({
      kind: 'new_order',
      order: order({
        customerName: '<b>&_*[',
        city: 'Miami',
        address: 'Miami',
        landmark: 'Miami',
        notes: '<b>&_*[',
      }),
      items: [{ title: { en: 'Hostile', ar: '<b>&_*[' }, qty: 2, unitPrice: 40 }],
    })

    const sent = postedMessage(fetchMock)
    expect(sent.parse_mode).toBe('HTML')
    expect(sent.text).toContain('العميل:</b> &lt;b&gt;&amp;_*[')
    expect(sent.text).toContain('• &lt;b&gt;&amp;_*[ x2 - 80 EGP')
    expect(sent.text).toContain('<b>العنوان:</b>\nMiami')
    expect(sent.text.match(/Miami/g)).toHaveLength(1)
    expect(sent.text).toContain('ملاحظات:</b> &lt;b&gt;&amp;_*[')
    expect(sent.text).toContain('https://shop.example.test/admin/orders/QW-0123456789ABCDEF')
  })

  it('sends Arabic status labels and skips unchanged statuses', async () => {
    configureTelegram()
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200 })
    vi.stubGlobal('fetch', fetchMock)

    await notifyAdminTelegram({
      kind: 'status_change', order: order(), oldStatus: 'pending', newStatus: 'confirmed',
    })
    expect(postedMessage(fetchMock).text).toContain('قيد المراجعة ← مؤكد')

    fetchMock.mockClear()
    await notifyAdminTelegram({
      kind: 'status_change', order: order(), oldStatus: 'confirmed', newStatus: 'confirmed',
    })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('never throws when Telegram fetch fails', async () => {
    configureTelegram()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('private failure details')))
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    await expect(notifyAdminTelegram({
      kind: 'status_change', order: order(), oldStatus: 'pending', newStatus: 'confirmed',
    })).resolves.toBeUndefined()
    expect(warning).toHaveBeenCalledWith('Telegram admin notification failed', 'no HTTP status')
  })
})
