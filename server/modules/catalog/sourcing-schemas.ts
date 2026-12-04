import { z } from 'zod'

const short = z.string().trim().min(1).max(100)
const reference = z.string().trim().min(1).max(3000)
const integer = z.number().int().min(0).max(2147483647)

export const sourcingDataInput = z.object({
  supplier: short.optional(), brand: short.optional(), sku: short.optional(), barcode: short.optional(),
  packAmount: z.number().positive().max(2147483647).optional(), packUnit: z.enum(['g', 'kg', 'mL', 'L', 'count']).optional(),
  price: integer.optional(), stock: integer.optional(), images: reference.optional(), labelEvidence: reference.optional(),
  regulatoryEvidence: reference.optional(), notes: z.string().trim().min(1).max(4000).optional(),
}).strict().superRefine((data, context) => {
  if (data.packUnit === 'count' && data.packAmount !== undefined && !Number.isInteger(data.packAmount)) {
    context.addIssue({ code: 'custom', path: ['packAmount'], message: 'Count must be a whole number.' })
  }
  const controls = /[\u0000-\u001f\u007f]/
  for (const key of ['sku', 'barcode', 'supplier', 'brand'] as const) {
    if (data[key] && controls.test(data[key])) context.addIssue({ code: 'custom', path: [key], message: 'Use a single line of text.' })
  }
  for (const key of ['images', 'labelEvidence', 'regulatoryEvidence'] as const) {
    if (!data[key]) continue
    const references = data[key].split(/\r?\n/).map(line => line.trim()).filter(Boolean)
    if (references.some(line => controls.test(line) || (/^[a-z][a-z0-9+.-]*:\/\//i.test(line) && !/^https:\/\//i.test(line)))) {
      context.addIssue({ code: 'custom', path: [key], message: 'Use HTTPS links or plain document references, one per line.' })
    }
  }
})

export const sourcingEditInput = z.object({ version: integer, data: sourcingDataInput })
export const sourcingVerifyInput = z.object({ version: integer })
export const sourcingImportInput = z.object({
  csv: z.string().min(1).max(200000), preview: z.string().regex(/^[a-f0-9]{64}$/).optional(),
})
