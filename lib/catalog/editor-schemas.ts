import { z } from 'zod'
import { maxProductImages } from '../media/constants'

const arabicRanges = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/u
const arabicLetter = /[\u0621-\u063A\u0641-\u064A\u066E-\u066F\u0671-\u06D3\u06FA-\u06FC\u06FF\u0750-\u077F\u08A0-\u08C9\uFB50-\uFDFF\uFE70-\uFEFC]/u
const arabicIndicDigit = /[\u0660-\u0669\u06F0-\u06F9]/u

/** Shared field schemas used by every bilingual value in the catalog editor. */
export const englishText = () => z.string().max(10000).refine(value => {
  const trimmed = value.trim()
  return !trimmed || (!arabicRanges.test(trimmed) && !arabicIndicDigit.test(trimmed))
}, 'Please enter this field in English.')
export const arabicText = () => z.string().max(10000).refine(value => {
  const trimmed = value.trim()
  return !trimmed || arabicLetter.test(trimmed)
}, 'يرجى إدخال هذا الحقل بالعربية.')
const bilingual = z.object({ en: englishText(), ar: arabicText() })
const requiredText = (schema: ReturnType<typeof englishText>) => schema.refine(value => Boolean(value.trim()), 'This field is required.')
const requiredBilingual = z.object({ en: requiredText(englishText()), ar: requiredText(arabicText()) })
export type ProductEditorStep = 1 | 2 | 3

/** Collect language issues from every bilingual object, including nested arrays. */
export function productLanguageIssues(value: unknown): Array<{ path: string; message: string }> {
  const issues: Array<{ path: string; message: string }> = []
  const visit = (node: unknown, path: string[]) => {
    if (Array.isArray(node)) { node.forEach((item, index) => visit(item, [...path, String(index)])); return }
    if (!node || typeof node !== 'object') return
    const record = node as Record<string, unknown>
    if (typeof record.en === 'string' && typeof record.ar === 'string') {
      for (const language of ['en', 'ar'] as const) {
        const result = (language === 'en' ? englishText() : arabicText()).safeParse(record[language])
        if (!result.success) issues.push({ path: [...path, language].join('.'), message: result.error.issues[0].message })
      }
      return
    }
    for (const [key, child] of Object.entries(record)) visit(child, [...path, key])
  }
  visit(value, [])
  return issues
}

export function productEditorStepIssues(product: {
  title?: { en?: string; ar?: string }; category?: string;
  active?: boolean; images?: unknown[];
  variants?: Array<{ label?: { en?: string; ar?: string }; price?: number; stock?: number | null }>;
}, step: ProductEditorStep): Array<{ path: string; message: string }> {
  const issues = productLanguageIssues({ product }).filter(issue =>
    step === 3 || (issue.path.includes('.variants.') ? step === 2 : step === 1))
  const required = (path: string) => issues.push({ path, message: 'This field is required.' })
  if (step === 1) {
    if (!product.title?.en?.trim()) required('product.title.en')
    if (!product.title?.ar?.trim()) required('product.title.ar')
    if (!product.category?.trim()) issues.push({ path: 'product.category', message: 'Choose a category.' })
    if (product.active && !product.images?.length) issues.push({ path: 'product.images', message: 'Add a main product image before publishing.' })
  }
  if (step === 2) {
    if (!product.variants?.length) issues.push({ path: 'product.variants', message: 'Add at least one product option.' })
    product.variants?.forEach((variant, index) => {
      if (!variant.label?.en?.trim()) required(`product.variants.${index}.label.en`)
      if (!variant.label?.ar?.trim()) required(`product.variants.${index}.label.ar`)
      if (!variant.price || variant.price <= 0) issues.push({ path: `product.variants.${index}.price`, message: 'Enter a price greater than zero.' })
      if (variant.stock === undefined) issues.push({ path: `product.variants.${index}.stock`, message: 'Enter the available stock.' })
    })
  }
  return issues
}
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
  }).superRefine((product, ctx) => {
    const hasEnglishTitle = product.title.en.trim().length > 0
    const hasArabicTitle = product.title.ar.trim().length > 0
    if (product.active || product.status === 'active') {
      if (!hasEnglishTitle) ctx.addIssue({ code: 'custom', path: ['title', 'en'], message: 'This field is required.' })
      if (!hasArabicTitle) ctx.addIssue({ code: 'custom', path: ['title', 'ar'], message: 'This field is required.' })
      if (!product.images.length) ctx.addIssue({ code: 'custom', path: ['images'], message: 'Add a main product image before publishing.' })
    } else if (!hasEnglishTitle && !hasArabicTitle) {
      ctx.addIssue({ code: 'custom', path: ['title', 'en'], message: 'Enter a product title in at least one language to save a draft.' })
    }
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
