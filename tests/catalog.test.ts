import { describe, expect, it, vi } from 'vitest'
import { productTemplates } from '../config/product-templates'
import { categories, departments } from '../config/catalog'
import { demoCatalogEnabled, demoPin, neonDemoEnabled, neonFixture } from '../config/demo'
import { compareCatalog, filterCatalog } from '../lib/catalog/discovery'
import { validateBag } from '../lib/catalog/bag'
import { catalogEditorSchemas, productEditorStepIssues, productLanguageIssues } from '../lib/catalog/editor-schemas'
import { parseOptionMeasure } from '../lib/catalog/creation'
import { localized, validateProduct } from '../lib/catalog/rules'
import { variantLabel } from '../lib/catalog/copy'
import type { Product, PublicProduct, Variant, Verification } from '../lib/catalog/types'
import { isCurrentApproval, productFingerprint } from '../server/modules/catalog/verification'
import { reviewEvidence } from '../server/modules/catalog/service'
import app from '../server/app'
import { saveInput as serverSaveInput } from '../server/modules/catalog/schemas'

const bilingual = (en: string, ar = '') => ({ en, ar })
function sku(patch: Partial<Variant> = {}): Variant {
  return { id: 'sku-1', sku: 'ABC', pack: { amount: 150, unit: 'g' }, active: true, stock: 8, price: 400, sortOrder: 0, images: [], ...patch }
}
function product(category: string, type: string, variants: Variant[] = [sku()]): PublicProduct {
  return {
    id: 'product-1', slug: 'product', department: categories[category].department, category, type,
    title: bilingual('Example', 'مثال'), description: bilingual('Description'), images: [], goals: [],
    attributes: {}, facts: [], active: true, featured: false, imported: false, sortOrder: 0,
    createdAt: '2026-12-03T00:00:00.000Z', variants,
  }
}
function label(product: Product) {
  product.servingSize = bilingual('1 scoop (30 g)', 'مكيال واحد (٣٠ جم)')
  product.servings = 30
}

describe('approved launch configuration', () => {
  it('validates bilingual product copy without rewriting legacy or optional values', () => {
    const schema = catalogEditorSchemas().productInput
    const source = product('facial-cleansers', 'gentle-hydrating') as Product
    const base = { ...source, active: false, status: 'draft' as const, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      variants: source.variants.map(variant => ({ ...variant, id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })) }
    const check = (title: { en: string; ar: string }) => schema.safeParse({ ...base, title })
    expect(check(bilingual('Whey Protein 2kg', 'واي بروتين 2 كجم')).success).toBe(true)
    expect(check(bilingual('Whey بروتين', 'فيتامين C')).success).toBe(false)
    expect(check(bilingual('Vitamin C 500mg', 'Whey Protein')).success).toBe(false)
    expect(check(bilingual('Valid English', '')).success).toBe(true)
    expect(schema.safeParse({ ...base, title: bilingual('Draft title', ''), subtitle: bilingual('   ', '   ') }).success).toBe(true)
    expect(check(bilingual('Whey بروتين', '')).success).toBe(false)
    const issue = check(bilingual('نص عربي', '')).error?.issues[0]
    expect(issue?.message).toBe('Please enter this field in English.')
    const arabicIssue = check(bilingual('Valid English', 'Only Latin')).error?.issues[0]
    expect(arabicIssue?.message).toBe('يرجى إدخال هذا الحقل بالعربية.')
    const serverResult = serverSaveInput.safeParse({ product: { ...base, title: bilingual('Whey بروتين', 'واي بروتين') }, version: 0 })
    expect(serverResult.success).toBe(false)
    if (!serverResult.success) expect(serverResult.error.issues.some(issue => issue.message === 'Please enter this field in English.')).toBe(true)
  })

  it('requires a bilingual title and main image only for publication, while drafts need a title and category', () => {
    const source = product('facial-cleansers', 'gentle-hydrating') as Product
    const base = { ...source, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      variants: source.variants.map(variant => ({ ...variant, id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' })) }
    const schema = catalogEditorSchemas().productInput
    expect(schema.safeParse({ ...base, active: false, category: 'facial-cleansers', title: bilingual('Draft', '') }).success).toBe(true)
    expect(schema.safeParse({ ...base, active: false, category: '', title: bilingual('Draft', '') }).success).toBe(false)
    const publication = schema.safeParse({ ...base, active: true, category: 'facial-cleansers', title: bilingual('English', '') })
    expect(publication.success).toBe(false)
    if (!publication.success) expect(publication.error.issues.map(issue => issue.path.join('.'))).toContain('images')
    expect(productEditorStepIssues({ title: bilingual('', ''), category: '' }, 1).map(issue => issue.path))
      .toEqual(expect.arrayContaining(['product.title.en', 'product.title.ar', 'product.category']))
    expect(productEditorStepIssues({ title: bilingual('Title', 'عنوان'), category: 'x', variants: [{ label: bilingual('', ''), price: 0 }] }, 2))
      .toEqual(expect.arrayContaining([
        expect.objectContaining({ path: 'product.variants.0.label.en' }),
        expect.objectContaining({ path: 'product.variants.0.label.ar' }),
        expect.objectContaining({ path: 'product.variants.0.price' }),
        expect.objectContaining({ path: 'product.variants.0.stock' }),
      ]))
    expect(productLanguageIssues({ faqs: [{ question: bilingual('Mixed عربي', 'سؤال') }] })).toContainEqual({
      path: 'faqs.0.question.en', message: 'Please enter this field in English.',
    })
    const serverDraft = serverSaveInput.safeParse({ product: { ...base, active: false, status: 'draft', category: 'facial-cleansers', title: bilingual('Draft title', '') }, version: 0 })
    expect(serverDraft.success).toBe(true)
    const serverPublish = serverSaveInput.safeParse({ product: { ...base, active: true, status: 'active', category: 'facial-cleansers', title: bilingual('English title', ''), images: [] }, version: 0 })
    expect(serverPublish.success).toBe(false)
    if (!serverPublish.success) expect(serverPublish.error.issues.map(issue => issue.path.join('.')))
      .toEqual(expect.arrayContaining(['product.title.ar', 'product.images']))
  })

  it('derives package measures from simple option labels', () => {
    expect(parseOptionMeasure('200 mL')).toEqual({ amount: 200, unit: 'mL' })
    expect(parseOptionMeasure('1,5 kg')).toEqual({ amount: 1.5, unit: 'kg' })
    expect(parseOptionMeasure('٢٠٠ مل')).toEqual({ amount: 200, unit: 'mL' })
    expect(parseOptionMeasure('30 count')).toEqual({ amount: 30, unit: 'count' })
    expect(parseOptionMeasure('1.5 count')).toBeUndefined()
    expect(parseOptionMeasure('Large')).toBeUndefined()
  })

  it('uses localized option labels without hiding other storefront variant details', () => {
    const option = sku({ label: bilingual('1 kg', '١ كجم'), flavor: 'chocolate', pack: { amount: 1, unit: 'kg' } })
    expect(variantLabel(option, 'en')).toContain('1 kg')
    expect(variantLabel(option, 'en')).not.toContain('1 kg · 1 kg')
    expect(variantLabel(option, 'en').toLowerCase()).toContain('chocolate')
    expect(variantLabel(option, 'ar')).toContain('١ كجم')
  })

  it('generates a stable internal variant identifier when an owner omits SKU', () => {
    const variantId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
    const productId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
    const source = product('facial-cleansers', 'gentle-hydrating')
    const parsed = catalogEditorSchemas().saveInput.safeParse({
      version: 0,
      product: { ...source, active: false, status: 'draft', id: productId, slug: 'cleanser', variants: [{ ...source.variants[0], id: variantId, sku: undefined }] },
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.product.variants[0].sku).toBe(`QW-${variantId.replaceAll('-', '')}`)
  })

  it('keeps API reads explicitly uncacheable and noindexed', async () => {
    const response = await app.request('/api/health')
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('x-robots-tag')).toBe('noindex')
    const invalid = await app.request('/api/products?form=invalid')
    expect(invalid.status).toBe(400)
    expect(invalid.headers.get('cache-control')).toBe('no-store')
    expect(invalid.headers.get('x-robots-tag')).toBe('noindex')
  })

  it('accepts a synthetic wellness approval only in explicitly pinned Neon demo mode', () => {
    const host = 'example-pooler.neon.tech'
    const uri = 'postgresql://' + host + '/development?sslmode=require'
    const candidate: PublicProduct = { ...product('omega-3', 'fish-oil'), brand: 'qawam-demo-health-wellness', demoFixture: neonFixture }
    const variant: Variant = { ...candidate.variants[0], demoFixture: neonFixture }
    const fixture: Verification = {
      variantId: variant.id, fingerprint: productFingerprint(candidate, variant), status: 'approved', fixture: neonFixture,
      classification: 'test', authorization: 'test', labelReference: 'test', warnings: 'test', allowedClaims: 'test', channelEvidence: 'test',
    }
    try {
      vi.stubEnv('NODE_ENV', 'development')
      vi.stubEnv('VERCEL', undefined)
      vi.stubEnv('QAWAM_NEON_DEMO', '1')
      vi.stubEnv('QAWAM_NEON_DEMO_TARGET', demoPin(host + '|5432|/development'))
      vi.stubEnv('QAWAM_NEON_DEMO_BRANCH', 'a'.repeat(64))
      vi.stubEnv('DATABASE_URL', uri)
      expect(neonDemoEnabled()).toBe(true)
      expect(isCurrentApproval(candidate, variant, fixture)).toBe(true)
      expect(isCurrentApproval({ ...candidate, brand: 'commercial-brand' }, variant, fixture)).toBe(false)
      vi.stubEnv('DATABASE_URL', uri + '&host=alternate')
      expect(neonDemoEnabled()).toBe(false)
      vi.stubEnv('DATABASE_URL', uri.replace('/development', '/production'))
      expect(neonDemoEnabled()).toBe(false)
      vi.stubEnv('DATABASE_URL', uri)
      vi.stubEnv('NODE_ENV', 'production')
      expect(isCurrentApproval(candidate, variant, fixture)).toBe(false)
      vi.stubEnv('VERCEL', '1')
      vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', '1')
      expect(neonDemoEnabled()).toBe(true)
      expect(isCurrentApproval(candidate, variant, fixture)).toBe(true)
      vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', undefined)
      expect(neonDemoEnabled()).toBe(false)
    } finally { vi.unstubAllEnvs() }
  })

  it('enables demo records only on a dedicated loopback database in development', () => {
    const local = 'postgresql://demo@127.0.0.1:55429/qawam_demo_storefront'
    try {
      vi.stubEnv('NODE_ENV', 'development')
      vi.stubEnv('QAWAM_DEMO_CATALOG', '1')
      vi.stubEnv('VERCEL', undefined)
      vi.stubEnv('DATABASE_URL', local)
      expect(demoCatalogEnabled()).toBe(true)
      vi.stubEnv('DATABASE_URL', local + '?host=postgres.example')
      expect(demoCatalogEnabled()).toBe(false)
      vi.stubEnv('DATABASE_URL', local.replace('127.0.0.1', 'postgres.example'))
      expect(demoCatalogEnabled()).toBe(false)
      vi.stubEnv('DATABASE_URL', local.replace('qawam_demo_storefront', 'qawam_preview'))
      expect(demoCatalogEnabled()).toBe(false)
      vi.stubEnv('DATABASE_URL', local)
      vi.stubEnv('VERCEL', '1')
      expect(demoCatalogEnabled()).toBe(false)
      vi.stubEnv('VERCEL', undefined)
      vi.stubEnv('NODE_ENV', 'production')
      expect(demoCatalogEnabled()).toBe(false)
      vi.stubEnv('VERCEL', '1')
      vi.stubEnv('QAWAM_NEON_DEMO', '1')
      vi.stubEnv('QAWAM_NEON_DEMO_TARGET', demoPin('example-pooler.neon.tech|5432|/development'))
      vi.stubEnv('QAWAM_NEON_DEMO_BRANCH', 'a'.repeat(64))
      vi.stubEnv('QAWAM_NEON_DEMO_VERCEL', '1')
      vi.stubEnv('DATABASE_URL', 'postgresql://example-pooler.neon.tech/development?sslmode=require')
      expect(demoCatalogEnabled()).toBe(true)
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('retains 5 departments, 18 categories, and optional starter templates without a variant plan dependency', () => {
    expect(Object.keys(departments)).toHaveLength(5)
    expect(Object.keys(categories)).toHaveLength(18)
    expect(productTemplates).toHaveLength(27)
    expect(productTemplates.filter(item => item.department === 'sports-supplements').map(item => item.type)).not.toContain('eaa-powder')
  })

  it('lets the owner publish a valid directly managed product and variant without sourcing data', () => {
    const item = product('protein-powders', 'whey-isolate', [sku({
      flavor: 'chocolate', servingSize: bilingual('30 g', '30 جم'), servings: 30,
    })])
    item.slug = 'whey-isolate'
    item.facts = [{ code: 'protein', amount: 25, unit: 'g' }]
    expect(validateProduct(item, [])).toEqual([])
    expect(validateProduct({ ...item, variants: [{ ...item.variants[0], compareAt: item.variants[0].price }] }, []))
      .toContain('INVALID_COMPARE_AT:ABC')
  })
})

describe('validation and discovery', () => {
  it('detects duplicate pack, flavor and normalized weight combinations', () => {
    const item = product('protein-powders', 'whey-isolate', [
      sku({ flavor: 'chocolate', pack: { amount: 1000, unit: 'g' } }),
      sku({ id: 'sku-2', sku: 'SKU2', flavor: 'chocolate', pack: { amount: 1, unit: 'kg' } }),
    ])
    label(item)
    item.facts = [{ code: 'protein', amount: 25, unit: 'g' }]
    expect(validateProduct(item, [])).toEqual(['DUPLICATE_VARIANT'])
  })

  it('requires the same variant to match flavor, price and stock filters', () => {
    const item = product('protein-powders', 'whey-isolate', [
      sku({ flavor: 'chocolate', price: 600 }),
      sku({ id: 'sku-2', sku: 'SKU2', flavor: 'chocolate', price: 300, stock: 0 }),
      sku({ id: 'sku-3', sku: 'SKU3', flavor: 'strawberry', price: 450 }),
    ])
    expect(filterCatalog([item], { flavor: 'chocolate', price: 'under-500', available: true })).toEqual([])
    expect(filterCatalog([item], { flavor: 'strawberry', price: 'under-500', available: true })[0].variant.sku).toBe('SKU3')
  })

  it('supports overlapping skin types and English fallback', () => {
    const item = product('facial-cleansers', 'gentle-hydrating')
    item.attributes.skinType = ['dry', 'sensitive']
    expect(validateProduct(item, ['skinType'])).toEqual([])
    expect(validateProduct(item, [])).toContain('INVALID_ATTRIBUTE:skinType')
    expect(filterCatalog([item], { skinType: ['oily', 'sensitive'] })).toHaveLength(1)
    expect(localized(bilingual('Fallback'), 'ar')).toBe('Fallback')
  })

  it('requires separately declared EPA and DHA, along with separate pack and serving data', () => {
    const item = product('omega-3', 'fish-oil', [sku({ pack: { amount: 30, unit: 'count' } })])
    label(item)
    item.facts = [{ code: 'fish-oil', amount: 2, unit: 'g' }]
    expect(validateProduct(item, [])).toEqual(expect.arrayContaining(['FACT_REQUIRED:ABC:epa', 'FACT_REQUIRED:ABC:dha', 'PACK_COUNT_REQUIRED:ABC']))
    item.variants[0].packCount = 30
    item.facts.push({ code: 'epa', amount: 300, unit: 'mg' }, { code: 'dha', amount: 200, unit: 'mg' })
    expect(validateProduct(item, [])).toEqual([])
  })
})

describe('compare and SKU approval', () => {
  it('compares like bases and suppresses winners and specialized facts across categories', () => {
    const a = product('protein-powders', 'whey-isolate')
    const b = product('protein-powders', 'whey-concentrate-blend')
    label(a); label(b)
    a.facts = [{ code: 'protein', amount: 25, unit: 'g' }]
    b.facts = [{ code: 'protein', amount: 22000, unit: 'mg' }]
    expect(compareCatalog(a, b, 'ar')?.rows[0].winner).toBe('a')
    b.servingSize = bilingual('2 scoops (60 g)', 'مكيالان (٦٠ جم)')
    expect(compareCatalog(a, b, 'en')?.rows).toEqual([])
    expect(compareCatalog(a, product('shampoo', 'everyday-shampoo'), 'en')).toMatchObject({ limited: true, rows: [], servingWinner: null })
  })

  it('retains approval on routine stock and price edits and fails closed on changed labels or expiration', () => {
    const item = product('omega-3', 'fish-oil')
    const variant = item.variants[0]
    const beforeExpiry = new Date('2026-12-03T09:00:00Z')
    const approval: Verification = {
      variantId: variant.id, fingerprint: productFingerprint(item, variant), status: 'approved',
      classification: 'Test classification', authorization: 'Test evidence', labelReference: 'Test label',
      warnings: 'Test warnings', allowedClaims: 'Test claims', channelEvidence: 'Test channel',
      approvedBy: 'owner', approvedAt: beforeExpiry.toISOString(), expiresOn: '2026-12-03',
    }
    expect(isCurrentApproval(item, { ...variant, stock: 3, price: 900 }, approval, beforeExpiry)).toBe(true)
    expect(isCurrentApproval(item, { ...variant, packCount: 60 }, approval, beforeExpiry)).toBe(false)
    expect(isCurrentApproval(item, variant, approval, new Date('2026-12-03T22:10:00Z'))).toBe(false)
    expect(isCurrentApproval(item, variant, { ...approval, status: 'pending' }, beforeExpiry)).toBe(false)
  })

  it('guards the admin catalog and verification endpoints before processing unauthenticated requests', async () => {
    const response = await app.request('/api/admin/variants/123/review', { method: 'POST' })
    expect(response.status).toBe(401)
    expect(await response.json()).toMatchObject({ error: { code: 'AUTHENTICATION_REQUIRED' } })
    expect((await app.request('/api/health')).status).toBe(200)
    expect((await app.request('/api/admin/products/import', { method: 'POST' })).status).toBe(401)
  })

  it('checks the owner role before a staff member can approve evidence', async () => {
    await expect(reviewEvidence('sku-1', { outcome: 'approved', fingerprint: 'test', reviewVersion: 'test' },
      { id: 'staff', role: 'staff' })).rejects.toMatchObject({ status: 403, code: 'OWNER_REQUIRED' })
  })

  it('uses a structured error for an invalid public catalog filter', async () => {
    const response = await app.request('/api/products?price=invalid')
    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ error: { code: 'INVALID_REQUEST' } })
  })

  it('refreshes the bag from current eligible variants and removes unavailable SKU IDs', () => {
    const item = product('shampoo', 'everyday-shampoo', [sku({
      stock: 3, price: 120, images: [{ url: '/variant.webp', alt: bilingual('Variant image', 'صورة العبوة') }],
    })])
    item.images = [{ url: '/product.webp', alt: bilingual('Product image', 'صورة المنتج') }]
    expect(validateBag([item], [
      { kind: 'variant', id: 'sku-1', qty: 2 },
      { kind: 'variant', id: 'sku-1', qty: 2 },
      { kind: 'variant', id: 'ineligible', qty: 1 },
    ])).toMatchObject({ refreshed: [{ id: 'sku-1', price: 120, qty: 3, maxQuantity: 3, thumbnail: '/variant.webp',
      option: { en: '150 g', ar: '150 جم' } }], removed: ['ineligible'] })
  })
})
