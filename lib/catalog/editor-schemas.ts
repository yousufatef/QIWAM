import { z } from 'zod'
import { maxProductImages } from '../media/constants'

const bilingual = z.object({ en: z.string().max(10000), ar: z.string().max(10000) })
const requiredText = z.string().max(10000).refine(value => Boolean(value.trim()), 'This field is required.')
const requiredBilingual = z.object({ en: requiredText, ar: requiredText })
export const publicationCopyInput = z.object({ title: requiredBilingual, description: requiredBilingual })
const token = z.string().trim().min(1).max(100)
const slug = token.regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
const integer = z.number().int().nonnegative().max(2147483647)
const positive = integer.min(1)
const unit = z.enum(['g', 'kg', 'mg', 'µg', 'kcal', 'IU', 'mL', 'L', 'count'])
export function catalogEditorSchemas(allowLocalImage: (url: string) => boolean = () => false) {
  const image = z.object({
    url: z.string().refine(value => z.url({ protocol: /^https$/ }).safeParse(value).success ||
      allowLocalImage(value), 'An HTTPS image URL is required'),
    publicId: token.optional(),
    alt: bilingual,
  })
  const fact = z.object({ code: token, amount: z.number().nonnegative(), unit })
  const attributes = z.record(token, z.union([z.string().max(1000), z.array(token).max(20), z.number(), z.boolean()]))
  const variantFields = z.object({
    id: z.uuid(),
    // Kept as a backward compatible internal identifier. New owner forms omit it;
    // the stable variant UUID supplies the generated value below.
    sku: token.optional(),
    label: bilingual.optional(),
    pack: z.object({ amount: z.number().positive(), unit: z.enum(['g', 'kg', 'mL', 'L', 'count']) }).optional(),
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
    status: z.enum(['active', 'inactive', 'archived']).optional(),
    options: attributes.optional(),
    vitaminCEvidence: z.object({
      form: bilingual,
      concentration: z.number().nonnegative().max(100),
      stabilityReference: z.string().trim().max(2000),
      claimsReference: z.string().trim().max(2000),
    }).optional(),
  })
  const wholePack = (value: { pack?: { unit: string; amount: number } }) => value.pack?.unit !== 'count' || Number.isInteger(value.pack.amount)
  const packError = { path: ['pack'], message: 'Pack count must be a whole number' }
  const variant = variantFields
    .transform(value => ({ ...value, sku: value.sku ?? `QW-${value.id.replaceAll('-', '')}` }))
    .refine(wholePack, packError)
  const variantPatch = variantFields.omit({ id: true }).partial().extend({ compareAt: integer.nullable().optional() }).refine(wholePack, packError)

  const productInput = z.object({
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
    status: z.enum(['draft', 'active', 'inactive', 'archived']).optional(),
    createdAt: z.iso.datetime(),
    variants: z.array(variant).max(80),
  })

  const saveInput = z.object({ product: productInput, version: integer })
  const importInput = z.object({ dryRun: z.boolean().default(true), items: z.array(saveInput).min(1).max(100) })

  const taxonomyInput = z.object({
    kind: z.enum(['department', 'category']),
    code: slug,
    slug: slug.optional(),
    department: slug.optional(),
    defaultType: slug.optional(),
    label: requiredBilingual,
    intro: bilingual.optional(),
    image: image.optional(),
    sortOrder: integer,
    active: z.boolean(),
  })
  const brandInput = z.object({ slug, name: requiredBilingual, country: token.optional(), description: bilingual.optional(), logo: z.url({ protocol: /^https$/ }).optional(), logoImage: image.optional(), active: z.boolean().optional() })

  return { productInput, variantInput: variant, variantPatch, saveInput, importInput, taxonomyInput, brandInput }
}
