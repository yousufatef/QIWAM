import type { Product, SourcingData } from '../../../lib/catalog/types'
import { sourcingLabels, sourcingStatus } from '../../../lib/catalog/sourcing'

export const sourcingFields = Object.keys(sourcingLabels) as Array<keyof SourcingData>
const metadata = ['product_slug', 'plan_key', 'product_title', 'product_title_ar', 'target_flavor', 'target_pack', 'sourcing_status', 'product_version'] as const
const headers = [...metadata, ...sourcingFields]
const numeric = new Set<keyof SourcingData>(['packAmount', 'price', 'stock'])
const spreadsheetPrefix = /^[\s\u0000-\u001f]*[=+@-]|^'/
const decodeText = (value: string) => value.startsWith("'") && spreadsheetPrefix.test(value.slice(1)) ? value.slice(1) : value

export function exportSourcing(items: Array<{ product: Product; version: number }>) {
  const escape = (value: string | number | undefined) => {
    const text = String(value ?? '')
    const safe = typeof value !== 'number' && spreadsheetPrefix.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }
  const rows = items.flatMap(({ product, version }) => (product.plannedVariants ?? []).map(plan => [
    product.slug, plan.key, product.title.en, product.title.ar, plan.flavor, plan.packTarget, sourcingStatus(product, plan), version,
    ...sourcingFields.map(field => plan.sourcing?.data[field]),
  ]))
  return '\ufeff' + [headers, ...rows].map(row => row.map(escape).join(',')).join('\r\n') + '\r\n'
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
    if (rows.length > 101) throw Error('Use no more than 100 sourcing rows.')
  }
  if (state === 'quoted') throw Error('A CSV cell has an unclosed quote.')
  if (value || row.length || state === 'closed') line()
  return rows.filter(cells => cells.some(cell => cell.trim()))
}

export function parseSourcingCsv(input: string) {
  const [header, ...rows] = parseRows(input)
  if (!header || header.length !== headers.length || !headers.every(key => header.includes(key))) {
    throw Error('Use the current sourcing export with its full column headers.')
  }
  if (!rows.length || rows.length > 100) throw Error('Provide 1–100 rows.')
  return rows.map((cells, index) => {
    const row = index + 2
    if (cells.length !== header.length) throw Error('Wrong column count in CSV row ' + row + '.')
    const cell = (key: string) => cells[header.indexOf(key)]
    const get = (key: string) => cell(key).trim()
    const candidate: Record<string, string | number> = {}
    for (const field of sourcingFields) {
      const value = get(field)
      if (!value) continue
      if (numeric.has(field)) candidate[field] = /^\d+(?:\.\d+)?$/.test(value) ? Number(value) : value
      else candidate[field] = decodeText(value)
    }
    const version = get('product_version')
    return { row, slug: get('product_slug'), key: get('plan_key'),
      title: { en: decodeText(cell('product_title')), ar: decodeText(cell('product_title_ar')) },
      version: /^\d+$/.test(version) ? Number(version) : undefined, candidate }
  })
}
