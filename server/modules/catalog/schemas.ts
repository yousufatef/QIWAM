import { z } from 'zod'
import { demoImagePath, neonDemoEnabled } from '../../../config/demo'
import { maxProductImages } from '../../../lib/media/constants'

const bilingual = z.object({ en: z.string().max(10000), ar: z.string().max(10000) })
const token = z.string().trim().min(1).max(100)
const slug = token.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const integer = z.number().int().nonnegative().max(2147483647)
const positive = integer.min(1)
const unit = z.enum(['g', 'kg', 'mg', 'µg', 'kcal', 'IU', 'mL', 'L', 'count'])
const image = z.object({
  url: z.string().refine(value => z.url({ protocol: /^https$/ }).safeParse(value).success ||
    (neonDemoEnabled() && demoImagePath(value)), 'An HTTPS image URL is required'),
  publicId: token.optional(),
  alt: bilingual,
})
const fact = z.object({ code: token, amount: z.number().nonnegative(), unit })
const attributes = z.record(token, z.union([z.string().max(1000), z.array(token).max(20), z.number(), z.boolean()]))
const variant = z.object({
  id: z.uuid(),
  sku: token,
  pack: z.object({ amount: z.number().positive(), unit: z.enum(['g', 'kg', 'mL', 'L', 'count']) }),
  packCount: positive.optional(),
  flavor: token.optional(),
  scent: bilingual.optional(),
  servingSize: bilingual.optional(),
  servings: positive.optional(),
  facts: z.array(fact).max(100).optional(),
  price: integer,
  compareAt: integer.optional(),
  stock: integer.nullable(),
  bestBefore: z.iso.date().optional(),
  images: z.array(image).max(maxProductImages),
  sortOrder: integer,
  active: z.boolean(),
  vitaminCEvidence: z.object({
    form: bilingual,
    concentration: z.number().nonnegative().max(100),
    stabilityReference: z.string().trim().max(2000),
    claimsReference: z.string().trim().max(2000),
  }).optional(),
}).refine(value => value.pack.unit !== 'count' || Number.isInteger(value.pack.amount), { path: ['pack'], message: 'Pack count must be a whole number' })

export const productInput = z.object({
  id: z.uuid(),
  slug,
  category: token,
  type: token,
  form: z.enum(['powder', 'capsule', 'tablet', 'softgel', 'liquid', 'bar', 'gel', 'lotion', 'cream', 'spray', 'other']).optional(),
  brand: slug.optional(),
  title: bilingual,
  description: bilingual,
  subtitle: bilingual.optional(),
  badge: bilingual.optional(),
  ingredients: bilingual.optional(),
  directions: bilingual.optional(),
  warnings: bilingual.optional(),
  texture: bilingual.optional(),
  skinFeel: bilingual.optional(),
  intendedUse: bilingual.optional(),
  country: token.optional(),
  images: z.array(image).max(maxProductImages),
  goals: z.array(token).max(12),
  attributes,
  facts: z.array(fact).max(100),
  servingSize: bilingual.optional(),
  servings: positive.optional(),
  featured: z.boolean(),
  imported: z.boolean(),
  vegan: z.boolean().optional(),
  sortOrder: integer,
  active: z.boolean(),
  createdAt: z.iso.datetime(),
  variants: z.array(variant).max(80),
})

export const saveInput = z.object({ product: productInput, version: integer })
export const importInput = z.object({ dryRun: z.boolean().default(true), items: z.array(saveInput).min(1).max(100) })
export const verificationInput = z.object({
  classification: token,
  authorization: z.string().trim().min(1).max(2000),
  labelReference: z.string().trim().min(1).max(2000),
  warnings: z.string().trim().min(1).max(3000),
  allowedClaims: z.string().trim().min(1).max(3000),
  channelEvidence: z.string().trim().min(1).max(2000),
  extraEvidence: z.string().trim().max(3000).optional(),
  expiresOn: z.iso.date().optional(),
})

export const reviewInput = z.object({
  outcome: z.enum(['approved', 'rejected']),
  fingerprint: z.string().min(1),
  reviewVersion: z.string().min(1),
})
export const assignmentsInput = z.object({ optionalAttributes: z.array(token).max(30) })
export const taxonomyInput = z.object({
  kind: z.enum(['department', 'category']),
  code: slug,
  label: bilingual,
  intro: bilingual.optional(),
  image: image.optional(),
  sortOrder: integer,
  active: z.boolean(),
}).refine(record => Boolean(record.label.en.trim() && record.label.ar.trim()), { path: ['label'], message: 'Both taxonomy names are required' })
export const brandInput = z.object({ slug, name: bilingual, country: token.optional(), description: bilingual.optional(), logo: z.url({ protocol: /^https$/ }).optional() })
  .refine(brand => Boolean(brand.name.en.trim() && brand.name.ar.trim()), { path: ['name'], message: 'Both brand names are required' })
