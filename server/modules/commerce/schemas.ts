import { z } from 'zod'
import { zoneCodes } from '../../../config/delivery'
import { egyptPhone, statuses } from '../../../lib/commerce'

const amount = z.number().int().min(0).max(2147483647)
const note = z.string().trim().max(500)
const number = z.string().trim().max(40).transform(value => value.toUpperCase())
const zone = z.enum(zoneCodes)
const promotion = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,32}$/)
export const orderNumber = /^QW-[A-F0-9]{16}$/
export const quoteInput = z.object({
  lines: z.array(z.object({ id: z.uuid(), qty: z.number().int().min(1).max(20) })).min(1).max(30),
  zone, promo: promotion.optional(),
})
export const customerInput = z.object({
  customerName: z.string().trim().min(2).max(80),
  phone: z.string().max(40).transform(egyptPhone).pipe(z.string({ error: 'Invalid Egyptian mobile number' })),
  email: z.email().trim().max(254).optional(),
  city: z.string().trim().min(2).max(60),
  address: z.string().trim().min(5).max(200),
  landmark: note.optional(), notes: note.optional(),
})
export const placeInput = quoteInput.extend({
  customer: customerInput, locale: z.enum(['en', 'ar']),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
})
export const lookupInput = z.object({ number, phone: z.string().max(40) })
export const trackingInput = z.union([
  z.strictObject({ number, token: z.string().max(100) }),
  z.strictObject({ privateToken: z.string().max(100) }),
])
export const trackingLinkInput = z.strictObject({ number, lookupToken: z.string().max(100) })
const optionalField = <T extends z.ZodType>(field: T) => z.preprocess(value => value === '' ? undefined : value, field.optional())
export const orderQuery = z.object({
  q: optionalField(z.string().trim().max(100)), status: optionalField(z.enum(statuses)),
  from: optionalField(z.iso.date()), to: optionalField(z.iso.date()),
  sort: optionalField(z.enum(['newest', 'oldest', 'total-high', 'total-low'])),
  page: z.coerce.number().int().min(1).max(10000).default(1),
}).refine(({ from, to }) => !from || !to || from <= to, { message: 'The end date must follow the start date.' })
export const transitionInput = z.object({
  from: z.enum(statuses), to: z.enum(statuses), reason: note.optional(), returned: z.boolean().optional(),
})
export const fulfillmentInput = z.object({
  courier: z.string().trim().max(100), courierReference: z.string().trim().max(100),
  fulfillmentNote: note,
})
export const zoneInput = z.object({
  code: zone, active: z.boolean(), fee: amount.nullable(),
  daysMin: z.number().int().min(1).max(365).nullable(), daysMax: z.number().int().min(1).max(365).nullable(),
}).refine(value => (!value.active || (value.fee !== null && value.daysMin !== null && value.daysMax !== null)) &&
  (value.daysMin === null || value.daysMax === null || value.daysMax >= value.daysMin), { message: 'Enter a fee and a valid delivery window.' })
export const promoInput = z.object({
  code: promotion, kind: z.enum(['percent', 'fixed']), value: amount.min(1),
  minSubtotal: amount, expiresAt: z.iso.datetime().nullable(), usageLimit: amount.min(1).nullable(), active: z.boolean(),
}).refine(value => value.kind === 'fixed' || value.value <= 100, { message: 'Percentage must not exceed 100.' })

export type QuoteInput = z.infer<typeof quoteInput>
export type PlaceInput = z.infer<typeof placeInput>
