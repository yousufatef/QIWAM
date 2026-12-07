import { describe, expect, it } from 'vitest'
import type { Product } from '../lib/catalog/types'
import { exportCatalogCsv, parseCatalogCsv } from '../server/modules/catalog/catalog-csv'

const item: Product = {
  id: '42000000-0000-4000-8000-000000000001', slug: 'owner-managed-shampoo', category: 'shampoo', type: 'everyday-shampoo',
  title: { en: 'Owner product', ar: 'منتج المالك' }, description: { en: 'Line one, "quoted"\nline two', ar: '' },
  images: [], goals: [], attributes: {}, facts: [], featured: false, imported: false, sortOrder: 0, active: true,
  createdAt: '2026-12-07T00:00:00.000Z', variants: [{
    id: '42000000-0000-4000-8000-000000000002', sku: 'OWNER-SKU-01', pack: { amount: 250, unit: 'mL' },
    price: 250, compareAt: 300, stock: 4, images: [], sortOrder: 0, active: true,
  }],
}

describe('owner-managed catalog CSV', () => {
  it('exports editable product and variant data and parses a round trip', () => {
    const csv = exportCatalogCsv([{ product: item, version: 7 }])
    expect(csv).toContain('product_json')
    expect(csv).toContain('variant_json')
    const [parsed] = parseCatalogCsv(csv)
    expect(parsed.version).toBe(7)
    expect(parsed.product).toMatchObject({ slug: item.slug, title: item.title, description: item.description })
    expect(parsed.product.variants).toMatchObject(item.variants)
    expect(csv).not.toMatch(/supplier|sourcing|plannedVariants/i)
  })

  it('rejects malformed JSON, mismatched identities, and inconsistent rows for the same product', () => {
    const csv = exportCatalogCsv([{ product: item, version: 7 }])
    expect(() => parseCatalogCsv(csv.replace('"OWNER-SKU-01"', '"BROKEN'))).toThrow()
    expect(() => parseCatalogCsv(csv.replace('owner-managed-shampoo', 'different-slug'))).toThrow()
    const lines = csv.split('\r\n')
    expect(() => parseCatalogCsv([lines[0], lines[1], lines[1].replace('"7"', '"8"'), ''].join('\r\n'))).toThrow()
  })
})
