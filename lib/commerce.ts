import { freeShippingThreshold, type ZoneCode } from '../config/delivery'
import type { Copy, Locale } from './catalog/types'

export const statuses = ['pending', 'confirmed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled'] as const
export type Status = typeof statuses[number]
export const transitions: Record<Status, readonly Status[]> = {
  pending: ['confirmed', 'cancelled'], confirmed: ['shipped', 'cancelled'],
  shipped: ['out_for_delivery', 'delivered', 'cancelled'], out_for_delivery: ['delivered', 'cancelled'],
  delivered: [], cancelled: [],
}
export const courierHandoffReady = (courier: string | null | undefined, reference: string | null | undefined) =>
  Boolean(courier?.trim() && reference?.trim())
export const statusLabels: Record<Status, Copy> = {
  pending: { en: 'Pending', ar: 'قيد المراجعة' }, confirmed: { en: 'Confirmed', ar: 'مؤكد' },
  shipped: { en: 'Shipped', ar: 'تم الشحن' }, out_for_delivery: { en: 'Out for delivery', ar: 'خرج للتوصيل' },
  delivered: { en: 'Delivered', ar: 'تم التسليم' }, cancelled: { en: 'Cancelled', ar: 'ملغى' },
}

export function egyptPhone(value: string) {
  const digits = value.replace(/[٠-٩۰-۹]/g, char => String(char.charCodeAt(0) % 16)).replace(/[\s()-]/g, '')
  const national = digits.replace(/^(?:\+20|0020|20)(?:0)?/, '0')
  return /^01[0125]\d{8}$/.test(national) ? '+20' + national.slice(1) : undefined
}

export type Promo = {
  code: string; kind: 'percent' | 'fixed'; value: number; minSubtotal: number; active: boolean
  expiresAt: Date | null; usageLimit: number | null; usedCount: number
}

export function eligiblePromo(promo: Promo, subtotal: number, now: Date) {
  return promo.active && (!promo.expiresAt || promo.expiresAt > now) && subtotal >= promo.minSubtotal &&
    (promo.usageLimit === null || promo.usedCount < promo.usageLimit)
}

export function totals(subtotal: number, zoneFee: number, promo?: Promo) {
  const discount = promo ? (promo.kind === 'fixed' ? Math.min(subtotal, promo.value) : Math.floor(subtotal * promo.value / 100)) : 0
  const freeShippingRemaining = Math.max(0, freeShippingThreshold - (subtotal - discount))
  const deliveryFee = freeShippingRemaining ? zoneFee : 0
  return { subtotal, discount, deliveryFee, total: subtotal - discount + deliveryFee, freeShippingRemaining }
}

export type OrderLine = { id: string; qty: number }
export type QuotedLine = OrderLine & { sku: string; title: Copy; option: Copy; unitPrice: number; image: string | null }
export type DeliveryZone = { code: ZoneCode; name: Copy; fee: number; daysMin: number; daysMax: number }
export type QuoteView = ReturnType<typeof totals> & { lines: QuotedLine[]; zone: DeliveryZone; fingerprint: string }
export function quotePriceChanged(quote: Pick<QuoteView, 'lines'>, lines: Array<{ id: string; price: number }>) {
  const prices = new Map(lines.map(line => [line.id, line.price]))
  return quote.lines.some(line => prices.get(line.id) !== line.unitPrice)
}
export type OrderReceipt = { number: string; lookupToken: string; total: number; lines: OrderLine[] }
export const privateTokenPattern = /^[A-Za-z0-9_-]{43}$/
export type TrackingView = Pick<QuoteView, 'subtotal' | 'discount' | 'deliveryFee' | 'total'> & {
  lines: Array<Omit<QuotedLine, 'sku'> & { sku?: string }>
  number: string; status: Status; createdAt: string; zone?: Copy; city?: string; locale?: Locale
  daysMin: number; daysMax: number; courier?: string | null; courierReference?: string | null
  events: Array<{ status: Status; at: string }>
}

export function trackingStorageKey(number: string) { return 'qawam:tracking:' + number }




