import type { Product, Variant } from '../../../lib/catalog/types'
import type { EditRecord } from './service'
import { z } from 'zod'

const headers = ['product_slug', 'product_version', 'product_json', 'variant_id', 'variant_json'] as const
const spreadsheetPrefix = /^[\s\u0000-\u001f]*[=+@-]|^'/
const safeText = (value: string) => value.startsWith("'") && spreadsheetPrefix.test(value.slice(1)) ? value.slice(1) : value

export function exportCatalogCsv(items: EditRecord[]) {
  const cell = (value: string | number | undefined) => {
    const text = String(value ?? '')
    const safe = typeof value !== 'number' && spreadsheetPrefix.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const rows = items.flatMap(({ product, version }) => {
    const { variants, ...details } = product
    const productJson = JSON.stringify(details)
    const listed = variants.length ? variants : [undefined]
    return listed.map(variant => {
      const variantJson = variant ? { ...variant, vitaminCReview: undefined } : undefined
      return [product.slug, version, productJson, variant?.id, variantJson ? JSON.stringify(variantJson) : '']
    })
  })
  return '\ufeff' + [headers, ...rows].map(row => row.map(value => cell(value)).join(',')).join('\r\n') + '\r\n'
}

function parseRows(input: string) {
  const rows: string[][] = []
  let row: string[] = [], value = '', state: 'plain' | 'quoted' | 'closed' = 'plain'
  const source = input.replace(/^\ufeff/, '')
  const field = () => { row.push(value); value = ''; state = 'plain' }
  const line = () => { field(); rows.push(row); row = [] }
  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (state === 'quoted') {
      if (char === '"' && source[i + 1] === '"') { value += '"'; i++ }
      else if (char === '"') state = 'closed'
      else value += char
    } else if (char === ',') field()
    else if (char === '\r' || char === '\n') {
      if (char === '\r' && source[i + 1] === '\n') i++
      line()
    } else if (char === '"' && !value && state === 'plain') state = 'quoted'
    else if (state === 'closed' || char === '"') throw Error('Unexpected character after a CSV quote.')
    else value += char
    if (rows.length > 8001) throw Error('Catalog CSV supports up to 8,000 variant rows.')
  }
  if (state === 'quoted') throw Error('A CSV cell has an unclosed quote.')
  if (value || row.length || state === 'closed') line()
  return rows.filter(cells => cells.some(cell => cell.trim()))
}

export function parseCatalogCsv(input: string): EditRecord[] {
  const [header, ...rows] = parseRows(input)
  if (!header || header.length !== headers.length || new Set(header).size !== headers.length ||
      !headers.every(key => header.includes(key))) throw Error('Use a catalog export with its full column headers.')
  if (!rows.length || rows.length > 8000) throw Error('Provide 1–8,000 catalog rows.')

  const groups = new Map<string, { version: number; product: Omit<Product, 'variants'>; source: string; variants: Variant[] }>()
  for (const [index, cells] of rows.entries()) {
    const rowNumber = index + 2
    if (cells.length !== header.length) throw Error('Wrong column count in CSV row ' + rowNumber + '.')
    const get = (key: typeof headers[number]) => safeText(cells[header.indexOf(key)])
    const slug = get('product_slug').trim()
    const versionText = get('product_version').trim()
    const productSource = get('product_json')
    const variantId = get('variant_id').trim()
    const variantSource = get('variant_json')
    const version = /^\d+$/.test(versionText) ? Number(versionText) : NaN
    if (!slug || !Number.isSafeInteger(version)) throw Error('Product slug and numeric version are required in row ' + rowNumber + '.')
    let product: Omit<Product, 'variants'>
    let variant: Variant | undefined
    try {
      product = JSON.parse(productSource)
      if (variantSource.trim()) variant = JSON.parse(variantSource)
    } catch { throw Error('Product or variant JSON is invalid in row ' + rowNumber + '.') }
    if (product.slug !== slug || 'variants' in product || (variant && variant.id !== variantId) || (!variant && variantId)) {
      throw Error('Product slug or variant ID does not match its JSON in row ' + rowNumber + '.')
    }
    const saved = groups.get(slug)
    if (saved) {
      if (saved.version !== version || saved.source !== productSource) throw Error('Product rows must contain identical product JSON and version for ' + slug + '.')
    } else {
      groups.set(slug, { version, product, source: productSource, variants: [] })
    }
    if (variant) groups.get(slug)!.variants.push(variant)
  }
  return [...groups.values()].map(({ version, product, variants }) => ({
    version,
    product: { ...product, variants },
  }))
}

export const catalogCsvInput = z.object({
  csv: z.string().min(1).max(8_000_000),
  dryRun: z.boolean().default(true),
})
