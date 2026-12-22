import { zValidator } from '@hono/zod-validator'
import { Hono, type ValidationTargets } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { after } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { SITE } from '../config/site'
import { neonDemoEnabled, vercelPreview } from '../config/demo'
import { zoneCodes } from '../config/delivery'
import { goals } from '../config/catalog'
import { filterCatalog, compareCatalog, type Filters } from '../lib/catalog/discovery'
import { searchQueryLimit } from '../lib/catalog/search-query'
import { activeCatalogTaxonomy, isProductForm } from '../lib/catalog/listing'
import type { Actor, ProductForm } from '../lib/catalog/types'
import { validateBag } from '../lib/catalog/bag'
import { login, revokeSessions, session, sessionSeconds } from './modules/auth/service'
import { passwordResetReady, requestPasswordReset, resetAdminPassword } from './modules/auth/password-reset'
import { adminCatalog, adminProduct, changeVariant, clearAssignments, deactivateTaxonomy, deleteBrand, deleteProduct, importCatalog, listBrands, listPublicBrands, publicCatalog, reviewEvidence, reviewVitaminC, saveAssignments, saveProduct, saveTaxonomy, storefrontCatalog, submitEvidence, taxonomy } from './modules/catalog/service'
import { catalogContext, removeTaxonomy, resolveCatalogSlugs, writeAssignment, writeAssignments, writeAttribute, writeAttributeValue, writeBrand, writeType } from './modules/catalog/definitions'
import { assignmentsInput, attributeCode, attributeInput, brandInput, catalogCode, importInput, productInput, reviewInput, saveInput, taxonomyInput, typeInput, variantInput, variantPatch, verificationInput } from './modules/catalog/schemas'
import { CatalogError } from './shared/errors'
import { catalogCsvInput, exportCatalogCsv, parseCatalogCsv } from './modules/catalog/catalog-csv'
import { activeZones, deactivateDelivery, deletePromotion, deliverySettings, fulfillOrder, issueTrackingLink, limitTracking, listOrders, lookup, orderDetail, orderNotifications, placeOrder, previewOrderReadiness, promotionSettings, quote, replayOrder, requireOrderPlacement, saveDelivery, savePromotion, track, transitionOrder } from './modules/commerce/service'
import { fulfillmentInput, lookupInput, orderNumber, orderQuery, placeInput, promoInput, quoteInput, trackingInput, trackingLinkInput, transitionInput, zoneInput } from './modules/commerce/schemas'
import { database } from './db'
import { catalogMediaAssets } from './db/schema'
import { maxImageBytes, mediaAssetsEnabled, prepareProductImage, uploadProductImage, validateImageUpload } from './modules/media/provider'
import { cleanupMediaAssets } from './modules/media/references'
import { dispatchEmailOutbox, emailOutboxStatus } from './modules/email/outbox'

const app = new Hono<{ Variables: { actor: Actor } }>().basePath('/api')
function validate<Target extends keyof ValidationTargets, Schema extends z.ZodType>(target: Target, schema: Schema) {
  return zValidator(target, schema, (result, c) => {
    if (!result.success) return c.json({ error: {
      code: 'INVALID_REQUEST', message: 'INVALID_REQUEST',
      details: result.error.issues.map(issue => issue.path.join('.') + ': ' + issue.message),
    } }, 400)
  })
}
const filters = z.object({
  q: z.string().max(searchQueryLimit).optional(),
  department: z.string().optional(), category: z.string().optional(), brand: z.string().optional(),
  goal: z.string().optional(), type: z.string().optional(), flavor: z.string().optional(),
  form: z.custom<ProductForm>(isProductForm).optional(),
  skinType: z.string().optional().transform(value => value?.split(',').filter(Boolean)),
  available: z.literal('true').optional().transform(Boolean), sale: z.literal('true').optional().transform(Boolean),
  price: z.enum(['under-500', '500-1000', '1000-2000', 'over-2000']).optional(),
  sort: z.enum(['featured', 'newest', 'price-asc', 'price-desc', 'discount', 'per-serving', 'protein']).optional(),
})
const compareQuery = z.object({ a: z.string().min(1), b: z.string().min(1), aSku: z.string().optional(), bSku: z.string().optional(), locale: z.enum(['en', 'ar']).default('en') })

app.use('*', async (c, next) => {
  await next()
  c.header('Cache-Control', 'no-store')
  c.header('X-Robots-Tag', 'noindex')
})

app.onError((error, c) => {
  c.header('Cache-Control', 'no-store')
  c.header('X-Robots-Tag', 'noindex')
  if (error instanceof CatalogError) return c.json({ error: { code: error.code, message: error.code, details: error.details } }, error.status)
  const cause = error.cause
  if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23505') {
    return c.json({ error: { code: 'DUPLICATE_IDENTITY', message: 'DUPLICATE_IDENTITY' } }, 409)
  }
  if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23503') {
    return c.json({ error: { code: 'RECORD_IN_USE', message: 'RECORD_IN_USE' } }, 409)
  }
  console.error(error.name, 'Qawam API request failed')
  return c.json({ error: { code: 'INTERNAL_ERROR', message: 'INTERNAL_ERROR' } }, 500)
})

app.get('/health', c => c.json({ ok: true }))
app.get('/catalog', async c => {
  const [brands, tree, context] = await Promise.all([listPublicBrands(), taxonomy(), catalogContext()])
  const visible = activeCatalogTaxonomy(tree)
  const departments = Object.fromEntries(visible.departments.map(row => [row.code, row.label]))
  const categories = Object.fromEntries(visible.categories.map(row => [row.code, context.categories[row.code]]))
  return c.json({ departments, categories, goals, brands, taxonomy: [...visible.departments, ...visible.categories] })
})
app.get('/products', validate('query', filters), async c => {
  const filters = c.req.valid('query') satisfies Filters
  const [products, brands, resolved] = await Promise.all([storefrontCatalog(), filters.q ? listPublicBrands() : [], resolveCatalogSlugs(filters)])
  const items = filterCatalog(products, resolved, Object.fromEntries(brands.map(brand => [brand.slug, brand.name])))
  return c.json({ items, total: items.length })
})
app.get('/products/compare', validate('query', compareQuery), async c => {
  const query = c.req.valid('query')
  const products = await storefrontCatalog()
  const left = products.find(product => product.slug === query.a)
  const right = products.find(product => product.slug === query.b)
  if (!left || !right || left.id === right.id) throw new CatalogError(404, 'COMPARISON_NOT_FOUND')
  return c.json(compareCatalog(left, right, query.locale, query.aSku, query.bSku))
})
app.get('/products/:slug', async c => {
  const [product] = await storefrontCatalog(c.req.param('slug'))
  if (!product) throw new CatalogError(404, 'PRODUCT_NOT_FOUND')
  return c.json(product)
})
const bagInput = z.object({ lines: z.array(z.object({ kind: z.literal('variant'), id: z.uuid(), qty: z.number().int().min(1).max(20) })).max(30) })
app.post('/cart/validate', validate('json', bagInput), async c =>
  c.json(validateBag(await publicCatalog(), c.req.valid('json').lines)),
)

app.get('/delivery-zones', async c => c.json(await activeZones()))
app.post('/quote', validate('json', quoteInput), async c => c.json(await quote(c.req.valid('json'))))
app.post('/orders/receipt', async c => {
  const key = z.uuidv4().safeParse(c.req.header('Idempotency-Key'))
  if (!key.success) throw new CatalogError(400, 'INVALID_IDEMPOTENCY_KEY')
  const result = await replayOrder(key.data)
  if (!result) throw new CatalogError(404, 'ORDER_NOT_FOUND')
  return c.json(result)
})
app.post('/orders', async (c, next) => {
  requireOrderPlacement()
  const key = z.uuidv4().safeParse(c.req.header('Idempotency-Key'))
  if (!key.success) throw new CatalogError(400, 'INVALID_IDEMPOTENCY_KEY')
  const prior = await replayOrder(key.data)
  if (prior) return c.json(prior)
  await next()
}, validate('json', placeInput), async c => {
  const result = await placeOrder(c.req.header('Idempotency-Key') ?? '', c.req.valid('json'))
  after(() => dispatchEmailOutbox())
  return c.json(result)
})
function trackingIp(forwarded?: string) {
  return (process.env.VERCEL ? forwarded?.split(',')[0]?.trim() : undefined) || 'local'
}
app.post('/orders/tracking-link', validate('json', trackingLinkInput), async c => {
  await limitTracking(trackingIp(c.req.header('x-forwarded-for')), 'issue')
  const { number, lookupToken } = c.req.valid('json')
  return c.json(await issueTrackingLink(number, lookupToken))
})
app.post('/orders/track', validate('json', lookupInput), async c => {
  const ip = trackingIp(c.req.header('x-forwarded-for'))
  const { number, phone } = c.req.valid('json')
  return c.json(await lookup(number, phone, ip))
})
app.post('/orders/tracking', validate('json', trackingInput), async c => {
  const input = c.req.valid('json')
  if ('privateToken' in input) await limitTracking(trackingIp(c.req.header('x-forwarded-for')), 'resolve')
  return c.json(await track(input))
})

const loginBody = z.object({ email: z.email().max(254), password: z.string().min(1).max(72).refine(value => Buffer.byteLength(value) <= 72) })
app.post('/admin/login', validate('json', loginBody), async c => {
  const { email, password } = c.req.valid('json')
  const ip = (process.env.VERCEL ? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() : undefined) || 'local'
  const value = await login(email, password, ip)
  setCookie(c, SITE.cookieName, value, { maxAge: sessionSeconds, httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'Lax', path: '/' })
  return c.json({ ok: true })
})

const forgotBody = z.object({ email: z.string().trim().max(254).pipe(z.email()), locale: z.enum(['en', 'ar']).default('en') })
const resetBody = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  password: z.string().min(12).max(72).refine(value => Buffer.byteLength(value) <= 72),
})
app.post('/admin/forgot-password', bodyLimit({ maxSize: 4096 }), validate('json', forgotBody), c => {
  if (c.req.header('x-requested-with') !== SITE.csrfValue) throw new CatalogError(403, 'CSRF_HEADER_REQUIRED')
  if (!passwordResetReady()) throw new CatalogError(503, 'PASSWORD_RESET_UNAVAILABLE')
  const { email, locale } = c.req.valid('json')
  const ip = (process.env.VERCEL ? c.req.header('x-forwarded-for')?.split(',')[0]?.trim() : undefined) || 'local'
  after(async () => {
    try { await requestPasswordReset(email, ip, locale) }
    catch (error) { console.error('Admin password reset dispatch failed', error instanceof CatalogError ? error.code : 'INTERNAL_ERROR') }
  })
  return c.json({ ok: true }, 202)
})
app.post('/admin/reset-password', bodyLimit({ maxSize: 4096 }), validate('json', resetBody), async c => {
  if (c.req.header('x-requested-with') !== SITE.csrfValue) throw new CatalogError(403, 'CSRF_HEADER_REQUIRED')
  const { token, password } = c.req.valid('json')
  await resetAdminPassword(token, password)
  deleteCookie(c, SITE.cookieName, { path: '/' })
  return c.json({ ok: true })
})

app.use('/admin/*', async (c, next) => {
  const actor = await session(getCookie(c, SITE.cookieName))
  if (!actor) throw new CatalogError(401, 'AUTHENTICATION_REQUIRED')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method) && c.req.header('x-requested-with') !== SITE.csrfValue) {
    throw new CatalogError(403, 'CSRF_HEADER_REQUIRED')
  }
  c.set('actor', actor)
  await next()
})

app.get('/admin/me', c => c.json(c.get('actor')))
app.get('/admin/email/outbox', async c => {
  if (c.get('actor').role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
  if (process.env.EMAIL_ENABLED !== 'true') throw new CatalogError(503, 'EMAIL_INTEGRATION_DISABLED')
  return c.json(await emailOutboxStatus())
})
app.post('/admin/logout', c => {
  deleteCookie(c, SITE.cookieName, { path: '/' })
  return c.json({ ok: true })
})
app.post('/admin/logout-all', async c => {
  await revokeSessions(c.get('actor'))
  deleteCookie(c, SITE.cookieName, { path: '/' })
  return c.json({ ok: true })
})
const orderPath = z.object({ number: z.string().regex(orderNumber) })
const slugPath = z.object({ slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) })
const taxonomyPath = z.object({ kind: z.enum(['department', 'category']), code: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) })
const categoryPath = z.object({ category: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) })
const deliveryPath = z.object({ code: z.enum(zoneCodes) })
const promotionPath = z.object({ code: z.string().regex(/^[A-Z0-9-]{1,32}$/) })
app.get('/admin/orders', validate('query', orderQuery), async c => c.json(await listOrders(c.req.valid('query'))))
app.get('/admin/orders/notifications', validate('query', z.object({ readThrough: z.coerce.number().int().min(0).max(2147483647).default(0) })),
  async c => c.json(await orderNotifications(c.req.valid('query').readThrough)))
app.get('/admin/orders/preview-readiness', async c => {
  if (!vercelPreview() || !neonDemoEnabled()) throw new CatalogError(404, 'NOT_FOUND')
  if (c.get('actor').role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
  return c.json(await previewOrderReadiness())
})
app.get('/admin/orders/:number', validate('param', orderPath), async c => c.json(await orderDetail(c.req.valid('param').number)))
app.post('/admin/orders/:number/status', validate('param', orderPath), validate('json', transitionInput), async c => {
  const result = await transitionOrder(c.req.valid('param').number, c.req.valid('json'), c.get('actor'))
  after(() => dispatchEmailOutbox())
  return c.json(result)
})
app.put('/admin/orders/:number/fulfillment', validate('param', orderPath), validate('json', fulfillmentInput), async c =>
  c.json(await fulfillOrder(c.req.valid('param').number, c.req.valid('json'))))
app.get('/admin/delivery', async c => c.json(await deliverySettings(c.get('actor'))))
app.put('/admin/delivery', validate('json', zoneInput), async c => c.json(await saveDelivery(c.req.valid('json'), c.get('actor'))))
app.delete('/admin/delivery/:code', validate('param', deliveryPath), async c =>
  c.json(await deactivateDelivery(c.req.valid('param').code, c.get('actor'))))
app.get('/admin/promos', async c => c.json(await promotionSettings(c.get('actor'))))
app.put('/admin/promos', validate('json', promoInput), async c => c.json(await savePromotion(c.req.valid('json'), c.get('actor'))))
app.delete('/admin/promos/:code', validate('param', promotionPath), async c =>
  c.json(await deletePromotion(c.req.valid('param').code, c.get('actor'))))
app.get('/admin/catalog', async c => {
  const [context, brands, tree] = await Promise.all([catalogContext(), listBrands(), taxonomy()])
  const assignments = Object.fromEntries(Object.entries(context.categories).map(([code, definition]) => [code, definition.optional]))
  const productTemplates = Object.entries(context.categories).flatMap(([category, definition]) =>
    Object.entries(definition.types).map(([type, title]) => ({ category, department: definition.department, type, title })))
  return c.json({ ...context, productTemplates, assignments, brands, taxonomy: tree })
})
app.get('/admin/products', async c => {
  const items = await adminCatalog()
  return c.json({ items, total: items.length })
})
app.get('/admin/products/:slug', async c => c.json(await adminProduct(c.req.param('slug'))))
app.delete('/admin/products/:slug', validate('param', slugPath), async c => {
  const result = await deleteProduct(c.req.valid('param').slug, c.get('actor'))
  after(() => cleanupMediaAssets())
  return c.json(result)
})
const vitaminCReviewInput = z.object({ version: z.number().int().positive(), approved: z.boolean() })
app.post('/admin/products/:slug/variants/:variant/vitamin-c-review', validate('json', vitaminCReviewInput), async c => {
  const id = z.uuid().safeParse(c.req.param('variant'))
  if (!id.success) throw new CatalogError(400, 'INVALID_VARIANT_ID')
  const { version, approved } = c.req.valid('json')
  return c.json(await reviewVitaminC(c.req.param('slug'), id.data, version, approved, c.get('actor')))
})
app.get('/admin/catalog/export', async c => {
  c.header('Content-Type', 'text/csv; charset=utf-8')
  c.header('Content-Disposition', 'attachment; filename="qiwam-catalog.csv"')
  return c.body(exportCatalogCsv(await adminCatalog()))
})
app.post('/admin/catalog/import', validate('json', catalogCsvInput), async c => {
  const { csv, dryRun } = c.req.valid('json')
  let items: ReturnType<typeof parseCatalogCsv>
  try { items = parseCatalogCsv(csv) }
  catch (error) { throw new CatalogError(422, 'INVALID_CATALOG_CSV', error instanceof Error ? error.message : undefined) }
  const validated = []
  const invalid: string[] = []
  for (const item of items) {
    const parsed = productInput.safeParse(item.product)
    if (!parsed.success) invalid.push(...parsed.error.issues.map(issue =>
      `${item.product.slug} · ${issue.path.join('.') || 'product'} · ${issue.message}`))
    else validated.push({ version: item.version, product: parsed.data })
  }
  if (invalid.length) throw new CatalogError(422, 'INVALID_CATALOG_CSV', invalid)
  return c.json(await importCatalog(validated, dryRun, c.get('actor')))
})
app.put('/admin/products', validate('json', saveInput), async c => {
  const { product, version } = c.req.valid('json')
  const result = await saveProduct(product, version, c.get('actor'))
  after(() => cleanupMediaAssets())
  return c.json(result)
})
app.post('/admin/products/import', validate('json', importInput), async c => {
  const { items, dryRun } = c.req.valid('json')
  return c.json(await importCatalog(items, dryRun, c.get('actor')))
})
app.put('/admin/brands', validate('json', brandInput), async c => {
  const input = c.req.valid('json')
  const result = await writeBrand(c.get('actor'), input.slug, input, 'upsert')
  after(() => cleanupMediaAssets())
  return c.json(result)
})
app.delete('/admin/brands/:slug', validate('param', slugPath), async c => {
  const result = await deleteBrand(c.req.valid('param').slug, c.get('actor'))
  after(() => cleanupMediaAssets())
  return c.json(result)
})
app.put('/admin/taxonomy', validate('json', taxonomyInput), async c => {
  const result = await saveTaxonomy(c.get('actor'), c.req.valid('json'), 'update')
  after(() => cleanupMediaAssets())
  return c.json(result)
})
app.delete('/admin/taxonomy/:kind/:code', validate('param', taxonomyPath), async c =>
  c.json(await deactivateTaxonomy(c.get('actor'), c.req.valid('param').kind, c.req.valid('param').code)))
app.put('/admin/categories/:category/attributes', validate('json', assignmentsInput), async c => {
  const body = c.req.valid('json')
  return c.json('assignments' in body
    ? await writeAssignments(c.get('actor'), c.req.param('category'), body.assignments)
    : await saveAssignments(c.get('actor'), c.req.param('category'), body.optionalAttributes))
})
app.delete('/admin/categories/:category/attributes', validate('param', categoryPath), async c =>
  c.json(await clearAssignments(c.get('actor'), c.req.valid('param').category)))

const codePath = z.object({ code: catalogCode })
for (const kind of ['department', 'category'] as const) {
  const path = kind === 'department' ? '/admin/departments' : '/admin/categories'
  app.get(path, async c => c.json((await taxonomy()).filter(row => row.kind === kind)))
  app.get(`${path}/:code`, validate('param', codePath), async c => {
    const row = (await taxonomy()).find(record => record.kind === kind && record.code === c.req.valid('param').code)
    if (!row) throw new CatalogError(404, 'TAXONOMY_NOT_FOUND')
    return c.json(row)
  })
  app.post(path, validate('json', taxonomyInput.omit({ kind: true })), async c =>
    c.json(await saveTaxonomy(c.get('actor'), { ...c.req.valid('json'), kind }, 'create'), 201))
  app.patch(`${path}/:code`, validate('param', codePath), validate('json', taxonomyInput.omit({ code: true, kind: true })), async c => {
    const result = await saveTaxonomy(c.get('actor'), { ...c.req.valid('json'), kind, code: c.req.valid('param').code }, 'update')
    after(() => cleanupMediaAssets())
    return c.json(result)
  })
  app.delete(`${path}/:code`, validate('param', codePath), async c => {
    const result = await removeTaxonomy(c.get('actor'), kind, c.req.valid('param').code)
    after(() => cleanupMediaAssets())
    return c.json(result)
  })
}

app.get('/admin/brands', async c => c.json(await listBrands()))
app.get('/admin/brands/:code', validate('param', codePath), async c => {
  const brand = (await listBrands()).find(row => row.slug === c.req.valid('param').code)
  if (!brand) throw new CatalogError(404, 'BRAND_NOT_FOUND')
  return c.json(brand)
})
app.post('/admin/brands', validate('json', brandInput), async c => {
  const input = c.req.valid('json')
  return c.json(await writeBrand(c.get('actor'), input.slug, input, 'create'), 201)
})
app.patch('/admin/brands/:code', validate('param', codePath), validate('json', brandInput), async c => {
  const result = await writeBrand(c.get('actor'), c.req.valid('param').code, c.req.valid('json'), 'update')
  after(() => cleanupMediaAssets())
  return c.json(result)
})

const fieldPath = z.object({ code: attributeCode })
app.get('/admin/attributes', async c => c.json((await catalogContext()).attributes))
app.get('/admin/attributes/:code', validate('param', fieldPath), async c => {
  const { attributes } = await catalogContext()
  const { code } = c.req.valid('param')
  if (!Object.hasOwn(attributes, code)) throw new CatalogError(404, 'ATTRIBUTE_NOT_FOUND')
  return c.json({ code, ...attributes[code] })
})
app.post('/admin/attributes', validate('json', attributeInput), async c => {
  const { code, ...field } = c.req.valid('json')
  return c.json(await writeAttribute(c.get('actor'), code, field, true), 201)
})
app.patch('/admin/attributes/:code', validate('param', fieldPath), validate('json', attributeInput.and(z.object({ preserveValues: z.boolean().optional() }))), async c => {
  const { code, preserveValues, ...field } = c.req.valid('json')
  if (code !== c.req.valid('param').code) throw new CatalogError(422, 'CATALOG_IDENTITY_IS_STABLE')
  return c.json(await writeAttribute(c.get('actor'), code, current =>
    preserveValues && field.kind === current.kind ? { ...field, choices: current.choices } : field))
})
app.delete('/admin/attributes/:code', validate('param', fieldPath), async c =>
  c.json(await writeAttribute(c.get('actor'), c.req.valid('param').code, null)))

const valuePath = fieldPath.extend({ value: catalogCode })
app.post('/admin/attributes/:code/values', validate('param', fieldPath), validate('json', typeInput), async c => {
  const { code, label } = c.req.valid('json')
  return c.json(await writeAttributeValue(c.get('actor'), c.req.valid('param').code, code, label, true), 201)
})
app.patch('/admin/attributes/:code/values/:value', validate('param', valuePath), validate('json', typeInput.omit({ code: true })), async c => {
  const { code, value } = c.req.valid('param')
  return c.json(await writeAttributeValue(c.get('actor'), code, value, c.req.valid('json').label))
})
app.delete('/admin/attributes/:code/values/:value', validate('param', valuePath), async c => {
  const { code, value } = c.req.valid('param')
  return c.json(await writeAttributeValue(c.get('actor'), code, value, null))
})

const assignmentIdentity = z.object({ attribute: attributeCode, scope: z.enum(['product', 'variant']) })
const assignmentFields = z.object({ required: z.boolean(), sortOrder: z.number().int().min(0).max(2147483647) })
const assignmentPath = categoryPath.extend(assignmentIdentity.shape)
app.post('/admin/categories/:category/assignments', validate('param', categoryPath), validate('json', assignmentIdentity.extend(assignmentFields.shape)), async c => {
  const { attribute, scope, ...fields } = c.req.valid('json')
  return c.json(await writeAssignment(c.get('actor'), c.req.valid('param').category, { attribute, scope }, fields, true), 201)
})
app.patch('/admin/categories/:category/assignments/:scope/:attribute', validate('param', assignmentPath), validate('json', assignmentFields), async c => {
  const { category, ...key } = c.req.valid('param')
  return c.json(await writeAssignment(c.get('actor'), category, key, c.req.valid('json')))
})
app.delete('/admin/categories/:category/assignments/:scope/:attribute', validate('param', assignmentPath), async c => {
  const { category, ...key } = c.req.valid('param')
  return c.json(await writeAssignment(c.get('actor'), category, key, null))
})

const categoryTypePath = categoryPath.extend({ type: catalogCode })
app.post('/admin/categories/:category/types', validate('param', categoryPath), validate('json', typeInput), async c => {
  const { code, label } = c.req.valid('json')
  return c.json(await writeType(c.get('actor'), c.req.valid('param').category, code, label, true), 201)
})
app.patch('/admin/categories/:category/types/:type', validate('param', categoryTypePath), validate('json', typeInput.omit({ code: true })), async c => {
  const { category, type } = c.req.valid('param')
  return c.json(await writeType(c.get('actor'), category, type, c.req.valid('json').label))
})
app.delete('/admin/categories/:category/types/:type', validate('param', categoryTypePath), async c => {
  const { category, type } = c.req.valid('param')
  return c.json(await writeType(c.get('actor'), category, type, null))
})

const variantPath = slugPath.extend({ id: z.uuid() })
const versionInput = z.object({ version: z.number().int().positive() })
app.get('/admin/products/:slug/variants/:id', validate('param', variantPath), async c => {
  const { slug, id } = c.req.valid('param')
  const entry = await adminProduct(slug)
  const variant = entry.product.variants.find(row => row.id === id)
  if (!variant) throw new CatalogError(404, 'VARIANT_NOT_FOUND')
  return c.json({ variant, version: entry.version })
})
app.post('/admin/products/:slug/variants', validate('param', slugPath), validate('json', versionInput.extend({ variant: variantInput })), async c => {
  const { variant, version } = c.req.valid('json')
  return c.json(await changeVariant(c.req.valid('param').slug, variant.id, version, c.get('actor'), { create: variant }), 201)
})
app.patch('/admin/products/:slug/variants/:id', validate('param', variantPath), validate('json', versionInput.extend({ variant: variantPatch })), async c => {
  const { slug, id } = c.req.valid('param')
  const { version, variant } = c.req.valid('json')
  const { compareAt, ...fields } = variant
  const update = compareAt === undefined ? fields : { ...fields, compareAt: compareAt ?? undefined }
  const result = await changeVariant(slug, id, version, c.get('actor'), { update })
  after(() => cleanupMediaAssets())
  return c.json(result)
})
app.delete('/admin/products/:slug/variants/:id', validate('param', variantPath), validate('json', versionInput), async c => {
  const { slug, id } = c.req.valid('param')
  const result = await changeVariant(slug, id, c.req.valid('json').version, c.get('actor'), { remove: true })
  after(() => cleanupMediaAssets())
  return c.json(result)
})
app.post('/admin/media/upload', bodyLimit({
  maxSize: maxImageBytes + 64 * 1024,
  onError: () => { throw new CatalogError(413, 'MEDIA_FILE_TOO_LARGE') },
}), async c => {
  if (c.get('actor').role !== 'owner') throw new CatalogError(403, 'OWNER_REQUIRED')
  if (!mediaAssetsEnabled()) throw new CatalogError(503, 'MEDIA_PROVIDER_UNAVAILABLE')
  const data = await c.req.formData().catch(() => { throw new CatalogError(400, 'MEDIA_FILE_REQUIRED') })
  const file = data.get('file')
  if (!(file instanceof File)) throw new CatalogError(400, 'MEDIA_FILE_REQUIRED')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const format = validateImageUpload(bytes, file.type)
  const image = prepareProductImage()
  const db = database()
  // Register the asset before calling the provider so a lost response can still be cleaned up.
  await db.insert(catalogMediaAssets).values({ ...image, format, bytes: bytes.length, uploadedBy: c.get('actor').id })
  try {
    const uploadedBytes = await uploadProductImage(bytes, image.publicId)
    await db.update(catalogMediaAssets).set({ bytes: uploadedBytes }).where(eq(catalogMediaAssets.publicId, image.publicId))
  } catch (error) {
    // The scheduled sweep can reconcile staged assets after the provider has finished processing.
    if (error instanceof CatalogError) throw error
    throw new CatalogError(502, 'MEDIA_REGISTRATION_FAILED')
  }
  return c.json({ image: { url: image.url, publicId: image.publicId, alt: { en: '', ar: '' } } }, 201)
})
app.get('/cron/integrations', async c => {
  const expected = process.env.CRON_SECRET
  const provided = c.req.header('authorization')?.replace(/^Bearer\s+/i, '')
  if (!expected || !provided || expected.length !== provided.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(provided))) {
    throw new CatalogError(401, 'CRON_AUTH_REQUIRED')
  }
  const [email, media] = await Promise.all([dispatchEmailOutbox(25), cleanupMediaAssets(25)])
  return c.json({ email, media })
})
app.put('/admin/variants/:variant/verification', validate('json', verificationInput), async c => {
  const id = z.uuid().safeParse(c.req.param('variant'))
  if (!id.success) throw new CatalogError(400, 'INVALID_VARIANT_ID')
  return c.json(await submitEvidence(id.data, c.req.valid('json'), c.get('actor')))
})
app.post('/admin/variants/:variant/review', validate('json', reviewInput), async c => {
  const id = z.uuid().safeParse(c.req.param('variant'))
  if (!id.success) throw new CatalogError(400, 'INVALID_VARIANT_ID')
  return c.json(await reviewEvidence(id.data, c.req.valid('json'), c.get('actor')))
})

export default app
