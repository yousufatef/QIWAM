import { afterEach, describe, expect, it, vi } from 'vitest'
import app from '../server/app'
import { catalogBrands, catalogCategoryDefinitions, catalogCategoryTypes, catalogDepartments, catalogProducts, catalogVariants, catalogVerifications } from '../server/db/schema'
import { categories, defaultTaxonomy } from '../config/catalog'
import { searchQueryLimit } from '../lib/catalog/search-query'

const { rows } = vi.hoisted(() => ({ rows: new Map<object, object[]>() }))

vi.mock('../server/db', () => {
  const db = {
    select: () => ({
      from(table: object) {
        const result = Promise.resolve(rows.get(table) ?? [])
        return Object.assign(result, { where: () => result, orderBy: () => result })
      },
    }),
    transaction: (work: (tx: unknown) => unknown) => work(db),
  }
  return { database: () => db }
})

afterEach(() => {
  rows.clear()
  vi.unstubAllEnvs()
})

function seedTaxonomy(hidden?: string) {
  const tree = defaultTaxonomy()
  rows.set(catalogDepartments, tree.filter(row => row.kind === 'department'))
  rows.set(catalogCategoryDefinitions, tree.filter(row => row.kind === 'category').map(row => ({
    ...row, active: row.code !== hidden, policy: { pack: true, wellness: row.department === 'health-wellness' },
  })))
  rows.set(catalogCategoryTypes, Object.entries(categories).flatMap(([category, definition]) =>
    Object.entries(definition.types).map(([code, label]) => ({ category, code, label }))))
}

describe('public product search API', () => {
  it('finds English and normalized Arabic queries through the real publication service', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://fixture@127.0.0.1/qawam_search_read_test')
    const products = [
      { id: 'listed', title: 'Whey isolate listed', brand: 'listed-brand' },
      { id: 'draft', title: 'Whey isolate draft', active: false, brand: 'draft-brand' },
      { id: 'inactive-sku', title: 'Whey isolate inactive SKU', variantActive: false },
      { id: 'unapproved', title: 'Whey omega unapproved', category: 'omega-3', type: 'fish-oil' },
      { id: 'hidden-category', title: 'Whey face wash hidden', category: 'facial-cleansers', type: 'gentle-hydrating' },
      { id: 'demo', title: 'Whey demo', brand: 'qawam-demo-sports-supplements' },
    ]
    rows.set(catalogProducts, products.map(row => ({
      id: row.id, slug: row.id, category: row.category ?? 'protein-powders', brand: row.brand ?? null,
      payload: {
        type: row.type ?? 'whey-isolate', form: 'powder', title: { en: row.title, ar: 'واي إِيسُولَات' }, description: { en: 'Test' },
        attributes: {}, facts: [], images: [], goals: [], featured: false, imported: false,
        sortOrder: 0, active: row.active ?? true, createdAt: '2026-12-04T00:00:00.000Z',
      },
    })))
    rows.set(catalogVariants, products.map(row => ({
      id: row.id + '-variant', productId: row.id, sku: 'SKU-' + row.id,
      payload: { pack: { amount: 900, unit: 'g' }, stock: 3, price: 450, images: [], sortOrder: 0, active: row.variantActive ?? true },
    })))
    seedTaxonomy('facial-cleansers')
    rows.set(catalogBrands, ['listed-brand', 'draft-brand', 'unassigned', 'qawam-demo-sports-supplements'].map(slug => ({
      slug, active: true, name: { en: slug, ar: slug },
    })))
    rows.set(catalogVerifications, [])

    for (const q of [' WHEY  ', 'وَاي  إيسولات']) {
      const response = await app.request('/api/products?' + new URLSearchParams({ q, form: 'powder', price: 'under-500', available: 'true' }))
      expect(response.status).toBe(200)
      expect(response.headers.get('cache-control')).toBe('no-store')
      const body = await response.json()
      expect(body.total).toBe(1)
      expect(body.items).toMatchObject([{ product: { slug: 'listed' }, variant: { sku: 'SKU-listed', price: 450 } }])
    }
    const catalog = await app.request('/api/catalog')
    const { brands } = await catalog.json()
    expect(brands.map((brand: { slug: string }) => brand.slug)).toEqual(['listed-brand'])
    expect(await (await app.request('/api/products?form=liquid&brand=listed-brand')).json()).toEqual({ items: [], total: 0 })
    expect((await app.request('/api/products?form=invented')).status).toBe(400)
  })

  it('rejects a query longer than the shared client and API limit', async () => {
    const response = await app.request('/api/products?q=' + 'a'.repeat(searchQueryLimit + 1))
    expect(response.status).toBe(400)
  })

  it('excludes inactive loopback wellness previews from search while preserving fixture browsing', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    vi.stubEnv('VERCEL', undefined)
    vi.stubEnv('QAWAM_DEMO_CATALOG', '1')
    vi.stubEnv('DATABASE_URL', 'postgresql://fixture@127.0.0.1/qawam_demo_search')
    seedTaxonomy()
    rows.set(catalogProducts, [{
      id: 'fish-oil', slug: 'fish-oil', category: 'omega-3', brand: 'qawam-demo',
      payload: { active: false, type: 'fish-oil', title: { en: 'Fish Oil', ar: 'زيت السمك' }, attributes: {} },
    }])
    rows.set(catalogVariants, [{
      id: 'sample-fish-oil', productId: 'fish-oil', sku: 'DEMO-FISH-OIL',
      payload: { active: false, stock: 0, pack: { amount: 30, unit: 'count' }, images: [], price: 300, sortOrder: 0 },
    }])
    const browse = await app.request('/api/products')
    expect(await browse.json()).toMatchObject({ total: 1, items: [{ product: { previewOnly: true } }] })
    const search = await app.request('/api/products?' + new URLSearchParams({ q: 'زيت السمك' }))
    expect(await search.json()).toEqual({ total: 0, items: [] })
  })
})
