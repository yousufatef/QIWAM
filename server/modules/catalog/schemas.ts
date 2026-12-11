import { z } from 'zod'
import { demoImagePath, neonDemoEnabled } from '../../../config/demo'
import { catalogEditorSchemas } from '../../../lib/catalog/editor-schemas'

const token = z.string().trim().min(1).max(100)
export const { productInput, variantInput, variantPatch, saveInput, importInput, taxonomyInput, brandInput } = catalogEditorSchemas(
  url => neonDemoEnabled() && demoImagePath(url),
)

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
export const catalogCode = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100)
export const attributeCode = z.string().regex(/^[a-zA-Z][a-zA-Z0-9-]*$/).max(100)
const label = z.object({ en: z.string().trim().min(1).max(200), ar: z.string().trim().min(1).max(200) })
export const typeInput = z.object({ code: catalogCode, label })
export const attributeInput = z.object({
  code: attributeCode, label, kind: z.enum(['text', 'number', 'boolean', 'single', 'multiple']),
  choices: z.record(catalogCode, label).optional(), unit: token.optional(),
}).refine(value => {
  const selects = value.kind === 'single' || value.kind === 'multiple'
  return selects ? Boolean(value.choices && Object.keys(value.choices).length) : !value.choices
}, { path: ['choices'], message: 'Select attributes need at least one allowed option.' })
export const assignmentsInput = z.union([
  z.object({ assignments: z.array(z.object({
    attribute: attributeCode, scope: z.enum(['product', 'variant']), required: z.boolean(), sortOrder: z.number().int().nonnegative().max(2147483647),
  })).max(100) }),
  z.object({ optionalAttributes: z.array(token).max(30) }),
])
