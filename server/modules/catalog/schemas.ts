import { z } from 'zod'
import { demoImagePath, neonDemoEnabled } from '../../../config/demo'
import { catalogEditorSchemas } from '../../../lib/catalog/editor-schemas'

const token = z.string().trim().min(1).max(100)
export const { productInput, saveInput, importInput, taxonomyInput, brandInput } = catalogEditorSchemas(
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
export const assignmentsInput = z.object({ optionalAttributes: z.array(token).max(30) })
