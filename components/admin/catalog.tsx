'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { AdminFormGuard } from './form-guard'
import { CatalogActions, CatalogDetails, CatalogSection, CatalogTable, useCatalogText } from './catalog-actions'
import type { VariantHistory } from '@/server/modules/catalog/service'
import { AdminEditorHeader, type AdminEditorTitle } from './editor-ui'
import { StoreImage } from '@/components/store/store-image'
import { attributes, categories, factDefinitions, flavorLabels, goals } from '@/config/catalog'
import { localized, validAttribute, wellness } from '@/lib/catalog/rules'
import { pathFor } from '@/lib/catalog/copy'
import { catalogEditorSchemas, productEditorStepIssues, productLanguageIssues, publicationCopyInput } from '@/lib/catalog/editor-schemas'
import { factIssues, productRequestIssues } from './product-validation'
import { parseOptionMeasure } from '@/lib/catalog/creation'
import { demoImagePath } from '@/lib/media/constants'
import { publicationReadiness } from '@/lib/catalog/readiness'
import type { AttributeValue, CatalogContext, Copy, Product, Role, Variant, Verification } from '@/lib/catalog/types'
import { AdminField, AdminFieldIssues, AttributeInput, Bilingual, emptyCopy, FactsEditor, ImagesEditor, NumberField } from './fields'
import { admin as englishAdmin, evidenceLabels, request } from './shared'
import { translateAdminError, translateAdminPath } from './copy'
import { useAdminLabels, useAdminLocale, useAdminText } from './navigation'
import { useStoreActionToast } from '@/components/store/action-feedback'
import { AdminRequestError, clearFieldIssuesForPath, editorFieldIssues, editorValidationOptions, fieldPathMatchesIssue, type FieldIssue } from './validation'
const { saveInput } = catalogEditorSchemas(demoImagePath)

function fieldPathFrom(event: FormEvent<HTMLFormElement>) {
  return event.target instanceof HTMLElement ? event.target.dataset.fieldPath : undefined
}
function slugFromTitle(value: string) {
  return value.toLocaleLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

export type Saved = { product: Product; version: number }
type Review = Verification & { current: boolean; reviewVersion: string }
type Entry = Saved & { verification?: Review[] }
type EditVariant = Omit<Variant, 'pack' | 'price' | 'stock'> & {
  pack?: Partial<NonNullable<Variant['pack']>>; price?: number; stock?: number | null
}
type EditProduct = Omit<Product, 'variants'> & { variants: EditVariant[] }
type EditEntry = Omit<Entry, 'product'> & { product: EditProduct }
type Brand = { slug: string; name: Copy }
type Evidence = Record<keyof typeof evidenceLabels, string> & { expiresOn: string }
const blankEvidence: Evidence = { classification: '', authorization: '', labelReference: '', warnings: '', allowedClaims: '', channelEvidence: '', extraEvidence: '', expiresOn: '' }

function draftVariant(label: Copy = { en: 'Default option', ar: 'الخيار الافتراضي' }): Variant {
  const id = crypto.randomUUID()
  return { id, sku: `QW-${id.replaceAll('-', '')}`, label, price: 0, stock: 0,
    images: [], sortOrder: 0, active: false }
}

function missingVariantFields(variant: EditVariant, requiresPack: boolean) {
  return [
    (requiresPack && (!(variant.pack?.amount && variant.pack.amount > 0) || !variant.pack.unit)) && 'exact pack amount and unit',
    variant.price === undefined && englishAdmin.price,
    variant.stock === undefined && 'confirmed stock',
  ].filter((value): value is string => typeof value === 'string')
}

function draft(definitions: CatalogContext['categories']): Entry {
  const category = ''
  const id = crypto.randomUUID()
  return {
    version: 0,
    product: { id, slug: `product-${id.slice(0, 8)}`, category, type: definitions[category]?.defaultType ?? Object.keys(definitions[category]?.types ?? {})[0] ?? '',
      title: emptyCopy, description: emptyCopy,
      attributes: {}, facts: [], images: [], goals: [], featured: false, imported: false, sortOrder: 0, active: false,
      createdAt: new Date().toISOString(), variants: [draftVariant()] },
  }
}

const blankCategory: CatalogContext['categories'][string] = {
  department: '', label: emptyCopy, types: {}, required: [], optional: [], facts: [], serving: false, flavor: false,
  wellness: false, pack: false,
}

function normalizeEntry(entry: Entry): EditEntry {
  const product = entry.product as EditProduct & { title?: Copy; description?: Copy; images?: Product['images']; variants?: EditVariant[] }
  const copy = (value?: Partial<Copy>): Copy => ({ en: typeof value?.en === 'string' ? value.en : '', ar: typeof value?.ar === 'string' ? value.ar : '' })
  const normalizedProduct = { ...product, title: copy(product.title), description: copy(product.description), images: product.images ?? [],
    attributes: product.attributes ?? {}, facts: product.facts ?? [], goals: product.goals ?? [], variants: (product.variants ?? []).map(variant => ({
      ...variant, images: variant.images ?? [], label: variant.label ? copy(variant.label) : undefined,
    })) }
  return { ...entry, product: normalizedProduct as EditProduct } as EditEntry
}

// Keep values for hidden category fields in the editor so switching back restores them.
// Only applicable values participate in creation checks and the submitted product.
function creationProduct(product: EditProduct, definition: CatalogContext['categories'][string]): EditProduct {
  const allowed = new Set([...definition.required, ...definition.optional, ...(definition.assignments ?? [])
    .filter(row => row.scope === 'product').map(row => row.attribute)])
  const options = new Set(definition.assignments?.filter(row => row.scope === 'variant').map(row => row.attribute))
  return {
    ...product,
    ...(!definition.serving && { servingSize: undefined, servings: undefined }),
    ...(!definition.serving && !definition.facts.length && { facts: [] }),
    ...(product.category !== 'body-moisturizers' && { texture: undefined, skinFeel: undefined, intendedUse: undefined }),
    attributes: Object.fromEntries(Object.entries(product.attributes).filter(([key]) => allowed.has(key))),
    variants: product.variants.map(item => ({
      ...item,
      ...(!definition.flavor && { flavor: undefined }),
      ...(!definition.wellness && { packCount: undefined }),
      options: item.options && Object.fromEntries(Object.entries(item.options).filter(([key]) => options.has(key))),
    })),
  }
}

function normalizeDraftProduct(product: EditProduct): EditProduct {
  return { ...product, active: false, status: product.status ?? 'draft', variants: product.variants.map(variant => ({
    ...variant, price: variant.price ?? 0, stock: variant.stock === undefined ? 0 : variant.stock,
  })) }
}

function productBasicsIssues(product: EditProduct, definition: CatalogContext['categories'][string], context: CatalogContext): FieldIssue[] {
  return [
    ...productEditorStepIssues(product, 1),
    ...(product.category && !context.categories[product.category] ? [{ path: 'product.category', message: 'Choose a valid category.' }] : []),
    ...definition.required.filter(code => !Object.hasOwn(product.attributes, code))
      .map(code => ({ path: `product.attributes.${code}`, message: 'This field is required.' })),
    ...(definition.serving && !product.servingSize?.en.trim() ? [{ path: 'product.servingSize.en', message: 'This field is required.' }] : []),
    ...(definition.serving && !product.servingSize?.ar.trim() ? [{ path: 'product.servingSize.ar', message: 'This field is required.' }] : []),
    ...(definition.serving && !product.servings ? [{ path: 'product.servings', message: 'This field is required.' }] : []),
    ...(product.category === 'body-moisturizers' ? (['texture', 'skinFeel', 'intendedUse'] as const).flatMap(field => [
      ...(!product[field]?.en.trim() ? [{ path: `product.${field}.en`, message: 'This field is required.' }] : []),
      ...(!product[field]?.ar.trim() ? [{ path: `product.${field}.ar`, message: 'This field is required.' }] : []),
    ]) : []),
    ...(wellness(product, context) ? (['ingredients', 'warnings'] as const).flatMap(field => [
      ...(!product[field]?.en.trim() ? [{ path: `product.${field}.en`, message: 'This field is required.' }] : []),
      ...(!product[field]?.ar.trim() ? [{ path: `product.${field}.ar`, message: 'This field is required.' }] : []),
    ]) : []),
  ].filter((issue, index, all) => all.findIndex(item => item.path === issue.path) === index)
}

function VerificationEditor({ variant, record, role, markDirty }: { variant: Variant; record?: Review; role: Role; markDirty: (id: string, dirty: boolean) => void }) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const t = useCatalogText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [evidence, setEvidence] = useState<Evidence>(() => record ? {
    classification: record.classification, authorization: record.authorization, labelReference: record.labelReference,
    warnings: record.warnings, allowedClaims: record.allowedClaims, channelEvidence: record.channelEvidence,
    extraEvidence: record.extraEvidence ?? '', expiresOn: record.expiresOn ?? '',
  } : blankEvidence)
  const [baseline] = useState(evidence)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const endpoint = '/variants/' + variant.id
  function changeEvidence(next: Evidence) {
    setEvidence(next)
    markDirty(variant.id, Object.keys(next).some(key => next[key as keyof Evidence] !== baseline[key as keyof Evidence]))
  }
  async function save(path: string, method: 'PUT' | 'POST', body: unknown) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await request(endpoint + path, method, body)
      markDirty(variant.id, false)
      notify(admin.updatedEvidence)
      router.refresh()
    } catch (error) {
      setMessage(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    } finally {
      setBusy(false)
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void save('/verification', 'PUT', { ...evidence, expiresOn: evidence.expiresOn || undefined })
  }
  function review(outcome: 'approved' | 'rejected') {
    if (!record) return
    void save('/review', 'POST', { outcome, fingerprint: record.fingerprint, reviewVersion: record.reviewVersion })
  }
  const option = localized(variant.label, locale) || (variant.pack ? `${variant.pack.amount} ${variant.pack.unit}` : tr('Product option'))
  if (record?.fixture) return <section className="panel stack">
    <h2><bdi>{option}</bdi></h2>
    <p>{tr('Development-only regulatory fixture. No commercial or regulatory approval was granted.')}</p>
    <p>{record.classification} · {record.current ? tr('Current for demo only') : tr('Inactive or stale fixture')}</p>
  </section>
  const state = record?.current ? 'approved' : record?.status === 'rejected' ? 'rejected' : 'pending'
  const explanation = !record ? t('Submit evidence for this SKU before it can be reviewed.', 'أرسل مستندات هذا الرمز قبل مراجعته.')
    : record.current ? t('This SKU has current verification approval.', 'هذا الرمز لديه موافقة تحقق سارية.')
      : record.status === 'approved' ? t('The approval expired or the product or SKU evidence changed. It needs a new review.', 'انتهت صلاحية الموافقة أو تغيّرت بيانات المنتج أو مستندات هذا الرمز. يلزم إجراء مراجعة جديدة.')
        : record.status === 'rejected' ? t('The submitted evidence was rejected. Update the evidence and submit it for review again.', 'رُفضت المستندات المقدمة. حدّثها وأعد إرسالها للمراجعة.')
          : t('Evidence was submitted and is waiting for an owner to review it.', 'أُرسلت المستندات وهي بانتظار مراجعة المالك.')
  const pendingEdits = Object.keys(evidence).some(key => evidence[key as keyof Evidence] !== baseline[key as keyof Evidence])
  return <section className="panel stack admin-verification-card">
    <header className="admin-page-heading"><div><h2><bdi>{option}</bdi></h2><p><bdi>{variant.sku ?? '—'}</bdi></p></div>
      <span className={'admin-chip admin-chip--review-' + state}>{admin[state]}</span></header>
    <p className="admin-note">{explanation}</p>
    {record && <section>
      <h3>{t('Submitted evidence', 'المستندات المقدمة')}</h3>
      <CatalogDetails fields={(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>).map(field => [tr(evidenceLabels[field]), record[field]])} />
    </section>}
    {role === 'owner' && record && <div className="row">
      <Button type="button" onClick={() => review('approved')} disabled={busy || record.current || pendingEdits}>{admin.approve}</Button>
      <Button type="button" variant="secondary" onClick={() => review('rejected')} disabled={busy || record.status === 'rejected' || pendingEdits}>{admin.reject}</Button>
    </div>}
    <details className="admin-verification-evidence" open={!record || undefined}>
      <summary>{record ? t('Update supporting evidence', 'تحديث المستندات الداعمة') : t('Add supporting evidence', 'إضافة المستندات الداعمة')}</summary>
      <form className="controls" onSubmit={submit}>
      {(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>).map(field => <label key={field}>{tr(evidenceLabels[field])}
        <textarea value={evidence[field]} required={field !== 'extraEvidence'} onChange={event => changeEvidence({ ...evidence, [field]: event.target.value })} />
      </label>)}
      <label>{tr('Evidence expiry date')}<input type="date" value={evidence.expiresOn} onChange={event => changeEvidence({ ...evidence, expiresOn: event.target.value })} /></label>
      <Button type="submit" loading={busy}>{admin.evidence}</Button>
      </form>
    </details>
    {message && <p role="alert" className="error">{message}</p>}
  </section>
}

function VariantEditor({ variant, product, change, reviewVitaminC, reviewBlocked, fieldPrefix, canUpload, mediaBusy, onUploadChange, context, canArchive }: {
  variant: EditVariant; product: EditProduct; change: (patch: Partial<EditVariant>) => void;
  reviewVitaminC?: (approved: boolean) => void; reviewBlocked: boolean; fieldPrefix: string; canUpload: boolean;
  mediaBusy: boolean; onUploadChange: (uploading: boolean) => void;
  context: CatalogContext; canArchive: boolean;
}) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const patch = change
  const category = context.categories[product.category]
  const requiresPack = category.pack || wellness(product, context)
  const options = category.assignments?.filter(row => row.scope === 'variant') ?? []
  const missing = missingVariantFields(variant, requiresPack)
  function optionValue(code: string, value?: AttributeValue) {
    const values = { ...variant.options }
    if (value === undefined) delete values[code]
    else values[code] = value
    patch({ options: values })
  }
  const vitaminEvidence = variant.vitaminCEvidence ?? { form: emptyCopy, concentration: 0, stabilityReference: '', claimsReference: '' }
  return <fieldset className="stack"><legend>{admin.variant} {variant.pack ? `${variant.pack.amount} ${variant.pack.unit ?? ''}` : (locale === 'ar' ? 'خيار المنتج' : 'Product option')}</legend>
    {missing.length > 0 && <p className="admin-note">{tr('Missing information')} · {missing.map(tr).join('، ')}</p>}
    <Bilingual fieldPath={`${fieldPrefix}.label`} label={tr('Option label')} value={variant.label ?? emptyCopy}
      onChange={label => patch({ label: label.en || label.ar ? label : undefined })} />
    <div className="controls">
      {(requiresPack || variant.pack) && <><NumberField required={requiresPack} fieldPath={`${fieldPrefix}.pack.amount`} label={admin.pack} value={variant.pack?.amount} step="any" onChange={amount => patch({ pack: { ...variant.pack, amount } })} />
      <AdminField label={admin.unit} fieldPath={`${fieldPrefix}.pack.unit`} required={requiresPack}><select value={variant.pack?.unit ?? ''} onChange={event => patch({ pack: { ...variant.pack, unit: (event.target.value || undefined) as NonNullable<EditVariant['pack']>['unit'] } })}>
        <option value="">{admin.choose}</option>
        {['g', 'kg', 'mL', 'L', 'count'].map(unit => <option key={unit}>{unit}</option>)}
      </select></AdminField>
      <NumberField fieldPath={`${fieldPrefix}.packCount`} label={admin.packCount} value={variant.packCount} onChange={packCount => patch({ packCount })} /></>}
      {category.flavor && <label>{admin.flavor}<select value={variant.flavor ?? ''} onChange={event => patch({ flavor: event.target.value || undefined })}>
        <option value="">{admin.choose}</option>
        {Object.entries(context.attributes.flavor?.choices ?? flavorLabels).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
      </select></label>}
      <NumberField required fieldPath={`${fieldPrefix}.price`} label={admin.price} value={variant.price} onChange={price => patch({ price })} />
      <NumberField fieldPath={`${fieldPrefix}.compareAt`} label={admin.compareAt} value={variant.compareAt} onChange={compareAt => patch({ compareAt })} />
      <NumberField required={variant.stock !== null} fieldPath={`${fieldPrefix}.stock`} label={admin.stock} value={variant.stock ?? undefined} onChange={stock => patch({ stock })} />
      <NumberField fieldPath={`${fieldPrefix}.sortOrder`} label={admin.order} value={variant.sortOrder} onChange={sortOrder => patch({ sortOrder: sortOrder ?? 0 })} />
      <label>{admin.bestBefore}<input data-field-path={`${fieldPrefix}.bestBefore`} type="date" value={variant.bestBefore ?? ''} onChange={event => patch({ bestBefore: event.target.value || undefined })} /></label>
      <label className="inline"><input type="checkbox" checked={variant.stock === null} onChange={event => patch({ stock: event.target.checked ? null : undefined })} />{admin.unlimited}</label>
      <label className="inline"><input data-field-path={`${fieldPrefix}.active`} type="checkbox" checked={variant.active} disabled={variant.status === 'archived' || (!variant.active && missing.length > 0)} onChange={event => patch({ active: event.target.checked })} />{admin.active}</label>
    </div>
    {(category.department === 'personal-care' || variant.scent) &&
      <Bilingual fieldPath={`${fieldPrefix}.scent`} label={admin.scent} value={variant.scent} onChange={scent => patch({ scent: scent.en || scent.ar ? scent : undefined })} />}
    {category.serving && <>
      <Bilingual fieldPath={`${fieldPrefix}.servingSize`} label={admin.servingSize} value={variant.servingSize} onChange={servingSize => patch({ servingSize: servingSize.en || servingSize.ar ? servingSize : undefined })} />
      <NumberField fieldPath={`${fieldPrefix}.servings`} label={admin.servings} value={variant.servings} onChange={servings => patch({ servings })} />
      <label className="inline"><input type="checkbox" checked={!variant.facts} onChange={event => patch({ facts: event.target.checked ? undefined : [...product.facts] })} />{admin.inherit}</label>
      {variant.facts && <FactsEditor fieldPrefix={`${fieldPrefix}.facts`} value={variant.facts} change={facts => patch({ facts })} />}
    </>}
    {options.length > 0 && <fieldset className="controls"><legend>{locale === 'ar' ? 'خيارات المتغير' : 'Variant options'}</legend>
      {options.map(row => <AttributeInput key={row.attribute} code={row.attribute} definition={context.attributes[row.attribute]}
        fieldPath={fieldPrefix + '.options.' + row.attribute} value={variant.options?.[row.attribute]} required={row.required}
        change={value => optionValue(row.attribute, value)} />)}
    </fieldset>}
    {Object.keys(variant.options ?? {}).filter(code => !options.some(row => row.attribute === code)).map(code =>
      <Button key={code} type="button" variant="secondary" onClick={() => optionValue(code)}>{admin.remove} <bdi>{code}</bdi></Button>)}
    {canArchive && <Button type="button" variant="secondary" onClick={() => patch({
      status: variant.status === 'archived' ? 'inactive' : 'archived', active: false,
    })}>{variant.status === 'archived' ? (locale === 'ar' ? 'استعادة المتغير' : 'Restore variant') : (locale === 'ar' ? 'أرشفة المتغير' : 'Archive variant')}</Button>}
    {product.type === 'vitamin-c' && <fieldset className="stack"><legend>{admin.vitaminC}</legend>
      <Bilingual fieldPath={`${fieldPrefix}.vitaminCEvidence.form`} label={admin.form} value={vitaminEvidence.form} onChange={form => patch({ vitaminCEvidence: { ...vitaminEvidence, form } })} />
      <NumberField fieldPath={`${fieldPrefix}.vitaminCEvidence.concentration`} label={admin.concentration} value={vitaminEvidence.concentration} step="any" onChange={concentration => patch({ vitaminCEvidence: { ...vitaminEvidence, concentration: concentration ?? 0 } })} />
      <label>{admin.stability}<input data-field-path={`${fieldPrefix}.vitaminCEvidence.stabilityReference`} value={vitaminEvidence.stabilityReference} onChange={event => patch({ vitaminCEvidence: { ...vitaminEvidence, stabilityReference: event.target.value } })} /></label>
      <label>{admin.claims}<input data-field-path={`${fieldPrefix}.vitaminCEvidence.claimsReference`} value={vitaminEvidence.claimsReference} onChange={event => patch({ vitaminCEvidence: { ...vitaminEvidence, claimsReference: event.target.value } })} /></label>
      <p className="admin-note">{product.demoFixture ? tr('Development example. Public Vitamin C claims are withheld.') :
        reviewBlocked ? tr('Save option changes before reviewing this evidence.') :
          variant.vitaminCReview ? tr('Approved for public display for this option.') : tr('Awaiting owner review. Check the product label and both supporting references before approving.')}</p>
      {reviewVitaminC && <Button data-field-path={`${fieldPrefix}.vitaminCReview`} type="button" className="secondary" disabled={reviewBlocked} onClick={() => reviewVitaminC(!variant.vitaminCReview)}>
        {variant.vitaminCReview ? tr('Withdraw Vitamin C approval') : tr('Approve Vitamin C for this option')}
      </Button>}
    </fieldset>}
    <ImagesEditor fieldPrefix={`${fieldPrefix}.images`} value={variant.images} canUpload={canUpload} disabled={mediaBusy} onUploadChange={onUploadChange} change={images => patch({ images })} />
  </fieldset>
}

export function AdminCatalog({ brands, role, area, initialEntry, isNew, heading, storefrontVisible, context: suppliedContext, initialVariant, history }: {
  initialVariant?: string; history: VariantHistory;
  storefrontVisible?: boolean; context?: CatalogContext
  heading?: AdminEditorTitle
  brands: Brand[]; role: Role;
  area: 'editor' | 'evidence'; initialEntry?: Entry; isNew: boolean;
}) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const router = useRouter()
  const notify = useStoreActionToast()
  const t = useCatalogText()
  const context: CatalogContext = suppliedContext ?? {
    attributes,
    categories: Object.fromEntries(Object.entries(categories).map(([code, def]) => [code, { ...def, wellness: def.department === 'health-wellness', pack: true }])),
  }
  const definitions = context.categories
  const [entry, setEntry] = useState<EditEntry | undefined>(() => initialEntry ? normalizeEntry(initialEntry) : (isNew ? draft(definitions) : undefined))
  const [persisted, setPersisted] = useState(initialEntry ? normalizeEntry(initialEntry) : undefined)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const [rejected, setRejected] = useState<EditProduct>()
  const [fieldIssues, setFieldIssues] = useState<FieldIssue[]>([])
  const [validation, setValidation] = useState<'step' | 'draft'>()
  const [saving, setSaving] = useState<'draft' | 'publish'>()
  const [busy, setBusy] = useState(false)
  const [changedBeforeSave, setChangedBeforeSave] = useState(false)
  const currentProduct = entry?.product
  const definition = currentProduct ? definitions[currentProduct.category] ?? blankCategory : undefined
  const candidate = isNew && currentProduct && definition ? creationProduct(currentProduct, definition) : currentProduct
  const dirty = persisted && currentProduct
    ? JSON.stringify(currentProduct) !== JSON.stringify(persisted.product)
    : changedBeforeSave
  const [dirtyEvidence, setDirtyEvidence] = useState<string[]>([])
  const [pendingUploads, setPendingUploads] = useState(0)
  const [editingVariant, setEditingVariant] = useState(initialVariant ?? (isNew ? entry?.product.variants[0]?.id : undefined))
  const [creationStep, setCreationStep] = useState<1 | 2 | 3>(1)
  const [visitedSteps, setVisitedSteps] = useState<Set<1 | 2 | 3>>(() => new Set([1]))
  const [pendingNavigation, setPendingNavigation] = useState<string>()
  const wizard = useRef<HTMLFormElement>(null)
  const [focusRequest, setFocusRequest] = useState<{ path?: string }>()
  useLayoutEffect(() => {
    const form = wizard.current
    if (!focusRequest || !form) return
    const { path } = focusRequest
    const controls = Array.from(form.querySelectorAll<HTMLElement>('[data-field-path]'))
    const match = path && (controls.find(control => control.dataset.fieldPath === path) ??
      controls.find(control => fieldPathMatchesIssue(path, control.dataset.fieldPath!)))
    const field = (match && (match.querySelector<HTMLElement>('input:not(:disabled),button:not(:disabled),select') ?? match)) ||
      form.querySelector<HTMLElement>('#creation-step-title')
    const accordion = field?.closest('details')
    if (accordion) accordion.open = true
    field?.focus({ preventScroll: true })
    field?.scrollIntoView({ block: path ? 'center' : 'start' })
  }, [focusRequest])

  function trackUpload(uploading: boolean) {
    setPendingUploads(count => count + (uploading ? 1 : -1))
  }

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    const guardNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const target = event.target
      if (!(target instanceof Element)) return
      const anchor = target.closest('a[href]')
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute('download')) return
      const destination = new URL(anchor.href, window.location.href)
      if (destination.origin !== window.location.origin ||
        (destination.pathname === window.location.pathname && destination.search === window.location.search)) return
      event.preventDefault()
      event.stopPropagation()
      setPendingNavigation(destination.pathname + destination.search + destination.hash)
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', guardNavigation, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', guardNavigation, true)
    }
  }, [dirty])

  function update(patch: Partial<EditProduct> | ((product: EditProduct) => Partial<EditProduct>)) {
    setChangedBeforeSave(true)
    setNotice('')
    setEntry(current => current && { ...current, product: { ...current.product, ...(typeof patch === 'function' ? patch(current.product) : patch) } })
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!entry || !candidate || busy || pendingUploads) return
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const publishing = submitter instanceof HTMLButtonElement && submitter.value === 'publish'
    if (publishing && (creationStep !== 3 || role !== 'owner' || publishDisabled)) return
    const product = publishing ? { ...candidate, status: 'active' as const, active: true,
      variants: candidate.variants.map(variant => ({ ...variant, active: true })) }
      : candidate.active ? candidate : normalizeDraftProduct(candidate)
    const validationOptions = editorValidationOptions(locale)
    const variants = product.variants.map(variant => !variant.pack?.amount && !variant.pack?.unit ? { ...variant, pack: undefined } : variant)
    const parsed = saveInput.safeParse({ product: { ...product, variants }, version: entry.version }, validationOptions)
    const copyResult = product.active && !persisted?.product.active && !product.demoFixture
      ? publicationCopyInput.safeParse(product, validationOptions) : undefined
    const facts = factIssues(product.facts, locale)
    if (!parsed.success || copyResult?.success === false || facts.length) {
      setFailed(true)
      const issues = [
        ...facts,
        ...(!parsed.success ? editorFieldIssues(parsed.error.issues) : []),
        ...(copyResult?.success === false ? editorFieldIssues(copyResult.error.issues, 'product') : []),
      ]
      const errors = formatIssues(issues)
      setValidation(publishing ? 'step' : 'draft')
      setFieldIssues([])
      if (errors[0]) focusFieldIssue(errors[0].path)
      setNotice('')
      return
    }
    setBusy(true)
    setSaving(publishing ? 'publish' : 'draft')
    setValidation(undefined)
    setFailed(false)
    setFieldIssues([])
    setNotice('')
    try {
      const saved = await request<Saved>('/products', 'PUT', parsed.data)
      setEntry(saved)
      setPersisted(saved)
      setChangedBeforeSave(false)
      notify(isNew && !publishing ? t('Draft saved.', 'تم حفظ المسودة.') : isNew ? tr('Product added successfully.') : admin.saved)
      router.replace(heading?.backHref ?? '/admin/products')
    } catch (error) {
      setFailed(true)
      const issues = error instanceof AdminRequestError ? productRequestIssues(error.fieldIssues, error.message, product.variants, locale) : []
      setRejected(candidate)
      setSaving(undefined)
      const errors = formatIssues(issues)
      setFieldIssues(errors)
      if (errors[0]) focusFieldIssue(errors[0].path)
      setNotice(errors.length ? '' : error instanceof Error && !(error instanceof TypeError)
        ? translateAdminError(locale, error.message) : t('Could not save. Check your connection and try again.', 'تعذر الحفظ. تحقق من الاتصال وأعد المحاولة.'))
      setBusy(false)
    }
  }
  async function removeSavedVariant(id: string) {
    if (!entry || busy || dirty || pendingUploads) throw new Error('CATALOG_VERSION_CONFLICT')
    setBusy(true)
    setFailed(false)
    try {
      const saved = await request<Entry>('/products/' + encodeURIComponent(entry.product.slug) + '/variants/' + encodeURIComponent(id), 'DELETE', { version: entry.version })
      const updated = { ...saved, verification: persisted?.verification?.filter(record => record.variantId !== id) }
      setPersisted(updated)
      setEntry(updated)
      setNotice(t('Variant deleted.', 'تم حذف المتغير.'))
      router.refresh()
    } finally { setBusy(false) }
  }
  async function reviewVitaminC(variantId: string, approved: boolean) {
    if (!entry || !entry.version || busy || pendingUploads || dirty || role !== 'owner') return
    setBusy(true)
    setFailed(false)
    setNotice('')
    try {
      const path = '/products/' + encodeURIComponent(entry.product.slug) + '/variants/' + encodeURIComponent(variantId) + '/vitamin-c-review'
      const result = await request<{ version: number; review?: Variant['vitaminCReview'] }>(path, 'POST', { version: entry.version, approved })
      const apply = <T extends EditEntry>(current: T | undefined): T | undefined => current && ({
        ...current, version: result.version, product: { ...current.product, variants: current.product.variants.map(variant =>
          variant.id === variantId ? { ...variant, vitaminCReview: result.review } : variant) },
      })
      setEntry(apply)
      setPersisted(apply)
      notify(approved ? tr('Vitamin C evidence approved.') : tr('Vitamin C approval withdrawn.'))
    } catch (error) {
      setFailed(true)
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    } finally { setBusy(false) }
  }
  const product = candidate
  const localizedFields = ['title', 'description', 'subtitle', 'badge', 'ingredients', 'directions', 'warnings'] as const

  if (!entry || !product) return null
  if (!definition) return null
  const optionalAttributes = definition.assignments?.filter(row => row.scope === 'product' && !row.required).map(row => row.attribute) ?? definition.optional
  const relevantAttributes = [...new Set([...definition.required, ...optionalAttributes])]
  const missingAttributes = definition.required.filter(code => !Object.hasOwn(product.attributes, code))
  const readiness = publicationReadiness(product as Product, definition.optional, brands.map(brand => brand.slug), entry.verification ?? [], context)
  const publishCandidate = { ...product, active: true, status: 'active' as const,
    variants: product.variants.map(variant => ({ ...variant, active: true, status: 'active' as const })) }
  const creationReadiness = publicationReadiness(publishCandidate as Product, definition.optional, brands.map(brand => brand.slug), entry.verification ?? [], context)
  const stepIssues = (step: 1 | 2 | 3): FieldIssue[] => {
    if (step === 1) {
      const basicsProduct = { ...product, active: product.active || (isNew && role === 'owner'), variants: [] }
      const issues = productBasicsIssues(basicsProduct, definition, context)
      issues.push(...factIssues(product.facts, locale))
      const missing = definition.facts.filter(code => !product.facts.some(fact => fact.code === code))
        .map(code => factDefinitions[code]?.label[locale] ?? code).join(', ')
      if (missing) issues.push({ path: 'product.facts', message: t('Add the required facts: ', 'أضف الحقائق المطلوبة: ') + missing })
      for (const [code, value] of Object.entries(product.attributes)) {
        if (!validAttribute(code, value, context.attributes[code])) issues.push({ path: 'product.attributes.' + code, message: t('Enter a valid value.', 'أدخل قيمة صالحة.') })
      }
      const copy = publicationCopyInput.safeParse(product, editorValidationOptions(locale))
      if (!copy.success) issues.push(...editorFieldIssues(copy.error.issues, 'product'))
      const parsed = saveInput.safeParse({ product: basicsProduct, version: entry.version }, editorValidationOptions(locale))
      if (!parsed.success) issues.push(...editorFieldIssues(parsed.error.issues))
      return issues
    }
    if (step === 2) {
      const issues = productEditorStepIssues(product, step)
      const requiresPack = definition.pack || wellness(product, context)
      const requiredVariantAttributes = definition.assignments?.filter(row => row.scope === 'variant' && row.required) ?? []
      product.variants.forEach((variant, index) => {
        if (requiresPack && !parseOptionMeasure(variant.label?.[locale] ?? variant.label?.en ?? '')) {
          issues.push({ path: `product.variants.${index}.label.${locale}`, message: 'Enter a size and unit, such as 200 mL or 1 kg.' })
        }
        if (wellness(product, context) && !variant.packCount) issues.push({ path: `product.variants.${index}.packCount`, message: 'Enter the number of items in this option.' })
        if (variant.compareAt !== undefined && variant.compareAt <= (variant.price ?? 0)) {
          issues.push({ path: `product.variants.${index}.compareAt`, message: t('Enter an original price above the selling price.', 'أدخل سعرًا أصليًا أعلى من سعر البيع.') })
        }
        if (product.category === 'creatine' && variant.flavor && variant.flavor !== 'unflavored') {
          issues.push({ path: `product.variants.${index}.flavor`, message: t('Choose unflavored for creatine.', 'اختر بدون نكهة للكرياتين.') })
        }
        if (definition.flavor && !variant.flavor) issues.push({ path: `product.variants.${index}.flavor`, message: 'Choose a flavor.' })
        for (const row of requiredVariantAttributes) if (!validAttribute(row.attribute, variant.options?.[row.attribute] ?? '', context.attributes[row.attribute])) {
          issues.push({ path: `product.variants.${index}.options.${row.attribute}`, message: 'This field is required.' })
        }
      })
      const parsed = saveInput.safeParse({ product, version: entry.version }, editorValidationOptions(locale))
      if (!parsed.success) issues.push(...editorFieldIssues(parsed.error.issues).filter(issue => issue.path.startsWith('product.variants')))
      return issues
    }
    const active = { ...publishCandidate, active: true, status: 'active' as const }
    const parsed = saveInput.safeParse({ product: active, version: entry.version }, editorValidationOptions(locale))
    const copy = publicationCopyInput.safeParse(active, editorValidationOptions(locale))
    return [
      ...productLanguageIssues({ product }),
      ...(!parsed.success ? editorFieldIssues(parsed.error.issues) : []),
      ...(!copy.success ? editorFieldIssues(copy.error.issues, 'product') : []),
    ].filter((issue, index, all) => all.findIndex(item => item.path === issue.path && item.message === issue.message) === index)
  }
  const locked = busy || pendingUploads > 0
  const saveDisabled = locked || (!isNew && !dirty)
  const publishDisabled = locked || !creationReadiness.ready
  const stepFor = (path: string) => path.startsWith('product.variants') ? 2 : 1
  const fieldName = (path: string) => {
    const parts = path.split('.')
    const key = parts.at(-1)!
    const language = key === 'ar' || key === 'en' ? key : undefined
    const name = language ? parts.at(-2)! : key
    const label = name === 'compareAt' ? t('Original price', 'السعر الأصلي') : name === 'label' ? tr('Option label') : name === 'title' ? t('Product name', 'اسم المنتج')
      : name === 'code' ? admin.factsCode : context.attributes[name]?.label[locale] ??
        admin[name as keyof typeof admin] ?? translateAdminPath(locale, name)
    const prefix = parts[1] === 'variants' && parts[2] ? t('Option', 'الخيار') + ' ' + (Number(parts[2]) + 1) + ' · '
      : parts[1] === 'facts' && parts[2] ? admin.factsCode + ' ' + (Number(parts[2]) + 1) + ' · ' : ''
    return prefix + label + (language ? ' (' + (language === 'ar' ? admin.arabic : admin.english) + ')' : '')
  }
  function formatIssues(raw: FieldIssue[]) {
    const issues = new Map<string, FieldIssue>()
    for (const issue of raw) {
      let { path, message } = issue
      if (path === 'product.type' && !product?.category) continue
      if (path === 'product.slug' && isNew) path = 'product.title.en'
      if (path.endsWith('.pack')) path = path.slice(0, -5) + '.label.' + locale
      if (issues.has(path)) continue
      if (path === 'product.servings' && message !== 'This field is required.') message = t('Enter a whole number of servings greater than zero.', 'أدخل عدد حصص صحيحًا أكبر من صفر.')
      if (message === 'This field is required.') message = t(fieldName(path) + ' is required.', 'يرجى إدخال ' + fieldName(path) + '.')
      if (path === 'product.category' && !product?.category) message = tr('Choose a category.')
      if (message === 'Enter a product title in at least one language to save a draft.') message = t(message, 'أدخل اسم المنتج بلغة واحدة على الأقل لحفظ المسودة.')
      if (issue.path === 'product.slug' && isNew) message = t('Use a shorter, unique English product name.', 'استخدم اسم منتج إنجليزيًا أقصر وفريدًا.')
      issues.set(path, { path, message: tr(message) })
    }
    return [...issues.values()]
  }
  const draftIssues = () => {
    const parsed = saveInput.safeParse({ product: product.active ? product : normalizeDraftProduct(product), version: entry.version }, editorValidationOptions(locale))
    return [...factIssues(product.facts, locale), ...(parsed.success ? [] : editorFieldIssues(parsed.error.issues))]
  }
  const basics = formatIssues(stepIssues(1))
  const options = visitedSteps.has(2) ? formatIssues(stepIssues(2)) : []
  const review = creationStep === 3 ? formatIssues(stepIssues(3)) : []
  const currentIssues = creationStep === 1 ? basics : creationStep === 2 ? options : review
  const serverIssues = fieldIssues.filter(({ path }) => {
    const read = (value: EditProduct) => path.split('.').slice(1).reduce<unknown>((node, key) =>
      node && typeof node === 'object' ? Reflect.get(node, key) : undefined, value)
    return rejected && rejected.category === product.category && Object.is(read(rejected), read(product))
  })
  const visibleIssues = formatIssues([
    ...serverIssues.filter(issue => stepFor(issue.path) === creationStep),
    ...(validation === 'draft' ? draftIssues() : validation === 'step' ? currentIssues : []),
  ])
  const detailsIssueCount = visibleIssues.filter(({ path }) => ['country', 'subtitle', 'badge', 'directions',
    ...(!wellness(product, context) ? ['ingredients', 'warnings'] : [])].includes(path.split('.')[1]) ||
    optionalAttributes.some(code => path === 'product.attributes.' + code)).length

  function showStep(step: 1 | 2 | 3, path?: string) {
    setCreationStep(step)
    setVisitedSteps(current => new Set([...current, step]))
    if (!path) {
      setValidation(undefined)
      setNotice('')
    }
    setFocusRequest({ path })
  }
  function focusFieldIssue(path: string) { showStep(stepFor(path), path) }
  function continueCreation() {
    if (locked) return
    setNotice('')
    setValidation('step')
    const blocking = [...serverIssues.filter(issue => stepFor(issue.path) === creationStep), ...currentIssues]
    if (blocking.length) {
      const paths = new Set(blocking.map(issue => issue.path))
      const first = Array.from(wizard.current?.querySelectorAll<HTMLElement>('[data-field-path]') ?? [])
        .find(control => paths.has(control.dataset.fieldPath!))
      focusFieldIssue(first?.dataset.fieldPath ?? blocking[0].path)
      return
    }
    showStep(creationStep === 1 ? 2 : 3)
  }
  function changeOption(variantId: string, label: Copy) {
    if (!product) return
    const variant = product.variants.find(item => item.id === variantId)
    if (!variant) return
    const pack = parseOptionMeasure(label[locale])
    update(current => ({ variants: current.variants.map(item => item.id === variantId ? {
      ...item, label, pack: pack ?? item.pack,
      ...(pack?.unit === 'count' && wellness(product, context) ? { packCount: pack.amount } : {}),
    } : item) }))
  }
  if (area === 'evidence') return <div className="stack admin-record-form">
    <AdminFormGuard dirty={dirtyEvidence.length > 0} />
    <p>{tr(admin.auditHint)} {tr('Evidence is private. An owner must approve each Health & Wellness option before it can be made available.')}</p>
    <Link href={'/admin/products/' + encodeURIComponent(product.slug)}>{tr('Open product editor')}</Link>
    <section className="panel stack"><h2>{t('Product label information', 'معلومات ملصق المنتج')}</h2>
      <CatalogDetails fields={[[admin.ingredients, localized(product.ingredients, locale) || '—'],
        [admin.warnings, localized(product.warnings, locale) || '—']]} /></section>
    {product.variants.length === 0 && <p className="panel">{tr('Add and save an inactive option before submitting evidence.')}</p>}
    {persisted?.product.variants.map(variant => {
      const record = initialEntry?.verification?.find(item => item.variantId === variant.id)
      return <VerificationEditor key={variant.id + (record?.reviewVersion ?? '')} variant={variant as Variant} record={record} role={role}
        markDirty={(id, changed) => setDirtyEvidence(current => changed ? [...new Set([...current, id])] : current.filter(item => item !== id))} />
    })}
  </div>
  if ((isNew && entry.version === 0) || area === 'editor') {
    const blockers = creationReadiness.checks.filter(check => !check.ready)
    const needsDetails = creationReadiness.categoryProblems
    const requirementText = (problem: string) => {
      if (problem.startsWith('ATTRIBUTE_REQUIRED:')) {
        const code = problem.split(':')[1]
        return (locale === 'ar' ? context.attributes[code]?.label.ar : context.attributes[code]?.label.en) ?? tr('Required category detail')
      }
      if (problem.startsWith('PACK_REQUIRED') || problem.startsWith('VARIANT_OPTION_REQUIRED')) return tr('Add the option size or required choice.')
      if (problem.startsWith('PACK_COUNT_REQUIRED')) return tr('Add the number of items in this option.')
      if (problem.startsWith('SERVING_REQUIRED')) return tr('Add serving size and servings in product details.')
      if (problem.startsWith('FLAVOR_REQUIRED')) return tr('Choose a flavor in product details.')
      if (problem.startsWith('FACT_REQUIRED')) return tr('Complete the required label facts in product details.')
      if (problem.includes('MOISTURIZER_DETAILS')) return tr('Complete the product use details in product editing.')
      return tr('Complete the required category details in product editing.')
    }
    const isOptionRequirement = (problem: string) => problem.startsWith('PACK_REQUIRED') || problem.startsWith('VARIANT_OPTION_REQUIRED') || problem.startsWith('PACK_COUNT_REQUIRED')
    return <AdminFieldIssues.Provider value={visibleIssues}>
      {pendingNavigation && <ConfirmDialog initiallyOpen title={t('Discard unsaved changes?', 'هل تريد تجاهل التغييرات غير المحفوظة؟')}
        description={tr('You have unsaved catalog changes. Leave this page and discard them?')}
        dir={locale === 'ar' ? 'rtl' : 'ltr'} confirmLabel={t('Discard', 'تجاهل')} cancelLabel={t('Keep editing', 'متابعة التحرير')}
        onDismiss={() => setPendingNavigation(undefined)} onConfirm={() => { setChangedBeforeSave(false); router.push(pendingNavigation) }}>{() => null}</ConfirmDialog>}
      <form ref={wizard} className="admin-editor admin-product-form admin-record-form admin-creation-wizard stack" noValidate onSubmit={event => {
        const submitter = (event.nativeEvent as SubmitEvent).submitter
        if (creationStep < 3 && (!(submitter instanceof HTMLButtonElement) || submitter.value !== 'draft')) {
          event.preventDefault()
          continueCreation()
        } else void save(event)
      }} aria-busy={busy}>
        {heading && <header className="admin-creation-heading">
          <Link href={heading.backHref}>{heading.backLabel}</Link>
          <div><h1>{heading.title}</h1>{heading.description && <p>{heading.description}</p>}</div>
          <span>{tr('Step')} {creationStep} {tr('of')} 3</span>
        </header>}
        <ol className="admin-creation-progress" aria-label={tr(isNew ? 'Product creation steps' : 'Product editing steps')}>
          {(['Product basics', 'Options & pricing', 'Review & publish'] as const).map((label, index) => {
            const step = (index + 1) as 1 | 2 | 3
            const errors = (step === creationStep ? visibleIssues : serverIssues).filter(issue => stepFor(issue.path) === step)
            const complete = step === 1 ? !basics.length : step === 2 && visitedSteps.has(2) && !options.length
            const reachable = step < creationStep || (visitedSteps.has(step) && !basics.length &&
              !serverIssues.some(issue => stepFor(issue.path) < step) && (step < 3 || !options.length))
            const status = errors.length ? tr('Has errors') : complete ? tr('Complete') :
              step === creationStep ? t('Current', 'الخطوة الحالية') : visitedSteps.has(step) ? t('In progress', 'قيد الإكمال') : tr('Not started')
            return <li key={label} className={`${step === creationStep ? 'is-current' : ''} ${errors.length ? 'has-errors' : complete ? 'is-complete' : 'is-not-started'}`}>
              <button type="button" aria-current={step === creationStep ? 'step' : undefined}
                disabled={locked || !reachable || step === creationStep} onClick={() => showStep(step)}>
                <span className="admin-creation-step-number">{complete && !errors.length ? '✓' : step}</span>
                <span>{tr(label)} <small className="admin-step-status">{status}{errors.length > 0 ? ` (${errors.length})` : ''}</small></span>
              </button>
            </li>
          })}
        </ol>
        {creationStep === 1 && <section className="admin-creation-step stack" inert={busy} aria-labelledby="creation-step-title">
          <div><h2 id="creation-step-title" tabIndex={-1}>{tr('Product basics')}</h2><p>{tr(isNew ? 'Start with the name, category, and main image.' : 'Update the product name, category, and images.')}</p></div>
          <Bilingual fieldPath="product.title" label={t('Product name', 'اسم المنتج')} value={product.title} required
            onChange={value => update({ title: value, ...(entry.version === 0 ? { slug: slugFromTitle(value.en) || `product-${product.id.slice(0, 8)}` } : {}) })} />
          <div className="creation-classification">
            <AdminField label={admin.category} fieldPath="product.category" required><select value={product.category} disabled={!isNew && role !== 'owner'} onChange={event => {
              const category = event.target.value
              const next = definitions[category]
              if (next) update({ category, type: next.defaultType ?? Object.keys(next.types)[0] ?? '' })
            }}><option value="">{tr('Select a category')}</option>{Object.entries(definitions).map(([code, item]) => <option key={code} value={code}>{item.label[locale]}</option>)}</select></AdminField>
            <AdminField label={admin.brand} fieldPath="product.brand"><select value={product.brand ?? ''} onChange={event => update({ brand: event.target.value || undefined })}>
              <option value="">{admin.none}</option>{brands.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name[locale]}</option>)}
            </select></AdminField>
            {Object.keys(definition.types).length > 1 && <AdminField label={admin.type} fieldPath="product.type" required><select value={product.type} onChange={event => update({ type: event.target.value })}>
              {Object.entries(definition.types).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
            </select></AdminField>}
          </div>
          <div>
            <ImagesEditor fieldPrefix="product.images" value={product.images} single={isNew} canUpload={role === 'owner'} disabled={busy}
              onUploadChange={trackUpload} change={images => update({ images })} />
            {!isNew && <p className="admin-creation-hint">{tr('Move an image to position 1 to make it the main image.')}</p>}
          </div>
          {definition.required.map(code => <AttributeInput key={code} fieldPath={`product.attributes.${code}`} code={code}
            definition={context.attributes[code]} value={product.attributes[code]} required change={value => {
              const attributes = { ...product.attributes }
              if (value === undefined) delete attributes[code]; else attributes[code] = value
              update({ attributes })
            }} />)}
          {(definition.serving || definition.facts.length > 0) && <section className="creation-label"><h3>{tr('Shared label information')}</h3>
            {definition.serving && <div className="creation-serving">
              <Bilingual fieldPath="product.servingSize" label={admin.servingSize} value={product.servingSize} required
                onChange={servingSize => update({ servingSize })} />
              <NumberField fieldPath="product.servings" label={admin.servings} value={product.servings} required min={1}
                onChange={servings => update({ servings })} />
            </div>}
            <FactsEditor compact requiredCodes={definition.facts} fieldPrefix="product.facts" value={product.facts} change={facts => update({ facts })} />
          </section>}
          <h3>{t('Product details', 'تفاصيل المنتج')}</h3>
          <Bilingual fieldPath="product.description" label={admin.description} value={product.description} long required onChange={description => update({ description })} />
          {product.category === 'body-moisturizers' && (['texture', 'skinFeel', 'intendedUse'] as const).map(field => <Bilingual key={field}
            fieldPath={`product.${field}`} label={admin[field]} value={product[field]} required onChange={value => update({ [field]: value })} />)}
          {wellness(product, context) && (['ingredients', 'warnings'] as const).map(field => <Bilingual key={field}
            fieldPath={`product.${field}`} label={admin[field]} value={product[field]} long required onChange={value => update({ [field]: value })} />)}
          <details className="admin-optional-details" open={detailsIssueCount > 0 || undefined}><summary>{tr('Additional product details (optional)')}
            {detailsIssueCount > 0 && <span className="admin-error-count" aria-label={`${detailsIssueCount} ${tr('errors')}`}>{detailsIssueCount}</span>}</summary><div className="stack">
            {optionalAttributes.map(code => <AttributeInput key={code} fieldPath={`product.attributes.${code}`} code={code}
              definition={context.attributes[code]} value={product.attributes[code]} required={false} change={value => {
                const attributes = { ...product.attributes }
                if (value === undefined) delete attributes[code]; else attributes[code] = value
                update({ attributes })
              }} />)}
            {(['subtitle', 'badge', 'directions', ...(wellness(product, context) ? [] : ['ingredients', 'warnings'] as const)] as const).map(field => <Bilingual key={field}
              fieldPath={`product.${field}`} label={admin[field]} value={product[field]} long={field !== 'subtitle' && field !== 'badge'}
              onChange={value => update({ [field]: value })} />)}
            <AdminField label={admin.country} fieldPath="product.country"><input value={product.country ?? ''}
              onChange={event => update({ country: event.target.value || undefined })} /></AdminField>
          </div></details>
          <fieldset className="row"><legend>{tr('Visibility and merchandising')}</legend>
            <label className="inline"><input type="checkbox" checked={product.featured}
              onChange={event => update({ featured: event.target.checked })} />{admin.featured}</label>
          </fieldset>
        </section>}
        {creationStep === 2 && <section className="admin-creation-step stack" inert={busy} aria-labelledby="creation-step-title">
          <div><h2 id="creation-step-title" tabIndex={-1}>{tr('Options & pricing')}</h2><p>{tr('Set a price and available stock for each option.')}</p></div>
          {(definition.pack || wellness(product, context)) && <p className="admin-creation-hint">{tr('For packaged products, include the size and unit in the option label, for example 200 mL or 1 kg.')}</p>}
          {product.variants.map((variant, index) => <div className="admin-creation-option" key={variant.id}>
            <Bilingual fieldPath={`product.variants.${index}.label`} label={index === 0 ? tr('Default option label') : tr('Option label')}
              value={variant.label ?? emptyCopy} required onChange={label => changeOption(variant.id, label)} />
            {definition.flavor && <AdminField label={admin.flavor} fieldPath={`product.variants.${index}.flavor`} required>
              <select value={variant.flavor ?? ''} onChange={event => update(current => ({ variants: current.variants.map(item => item.id === variant.id
                ? { ...item, flavor: event.target.value || undefined } : item) }))}>
                <option value="">{admin.choose}</option>
                {Object.entries(context.attributes.flavor?.choices ?? flavorLabels).map(([code, label]) => <option value={code} key={code}>{label[locale]}</option>)}
              </select>
            </AdminField>}
            {(definition.assignments?.filter(row => row.scope === 'variant' && row.required) ?? []).map(row => {
              const optionValues = { ...variant.options }
              return <AttributeInput key={row.attribute} fieldPath={`product.variants.${index}.options.${row.attribute}`}
                code={row.attribute} definition={context.attributes[row.attribute]} value={variant.options?.[row.attribute]} required
                change={value => {
                  if (value === undefined) delete optionValues[row.attribute]
                  else optionValues[row.attribute] = value
                  update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, options: optionValues } : item) }))
                }} />
            })}
            {wellness(product, context) && <NumberField min={1} fieldPath={`product.variants.${index}.packCount`} label={admin.packCount}
              value={variant.packCount} required onChange={packCount => update(current => ({ variants: current.variants.map(item => item.id === variant.id
                ? { ...item, packCount } : item) }))} />}
            <div className="admin-creation-option-values">
              <NumberField min={1} fieldPath={`product.variants.${index}.price`} label={admin.price} value={variant.price}
                required onChange={price => update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, price } : item) }))} />
              <NumberField fieldPath={`product.variants.${index}.compareAt`} label={t('Original price (EGP)', 'السعر الأصلي (جنيه)')} value={variant.compareAt}
                onChange={compareAt => update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, compareAt } : item) }))} />
              <div className="stack">
                <NumberField fieldPath={`product.variants.${index}.stock`} label={admin.stock} value={variant.stock ?? undefined}
                  required={variant.stock !== null} disabled={variant.stock === null}
                  onChange={stock => update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, stock } : item) }))} />
                <label className="inline"><input type="checkbox" checked={variant.stock === null} onChange={event => update(current => ({
                  variants: current.variants.map(item => item.id === variant.id ? { ...item, stock: event.target.checked ? null : 0 } : item),
                }))} />{admin.unlimited}</label>
              </div>
            </div>
            {!isNew && <ImagesEditor fieldPrefix={`product.variants.${index}.images`} value={variant.images} canUpload={role === 'owner'} disabled={busy}
              onUploadChange={trackUpload} change={images => update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, images } : item) }))} />}
            {product.variants.length > 1 && <Button type="button" variant="secondary" onClick={() => update({ variants: product.variants.filter(item => item.id !== variant.id) })}>{tr('Remove option')}</Button>}
          </div>)}
          <Button type="button" variant="secondary" data-field-path="product.variants" onClick={() => {
            const number = product.variants.length + 1
            const variant = draftVariant({ en: `Option ${number}`, ar: `الخيار ${number}` })
            update({ variants: [...product.variants, variant] })
          }}>{tr('Add another option')}</Button>
        </section>}
        {creationStep === 3 && <section className="admin-creation-step stack" inert={busy} aria-labelledby="creation-step-title">
          <div><h2 id="creation-step-title" tabIndex={-1}>{tr('Review & publish')}</h2><p>{tr(isNew ? 'Check the product and its options before publishing.' : 'Review your changes and save the product.')}</p></div>
          {!isNew && wellness(product, context) && <aside className="admin-note"><p>{tr(admin.auditHint)}</p>
            {entry.version > 0 && <Link href={'/admin/verification/' + encodeURIComponent(product.slug)}>{tr('Open Health & Wellness review')}</Link>}
          </aside>}
          <div className="admin-creation-summary">
            {product.images[0] && <StoreImage src={product.images[0].url} alt={product.images[0].alt[locale]} width={104} height={104} unoptimized />}
            <div><h3>{product.title[locale] || product.title.en || product.title.ar || tr('Untitled product')}</h3>
              <p>{definition.label[locale]}{product.brand ? ` · ${brands.find(item => item.slug === product.brand)?.name[locale] ?? ''}` : ''}</p></div>
          </div>
          <ul className="admin-creation-option-summary">{product.variants.map(variant => <li key={variant.id}>
            <span>{variant.label?.[locale] || tr('Default option')}</span>
            <span className="admin-creation-option-summary-price"><bdi>{variant.price ?? 0} EGP</bdi>
              {variant.compareAt !== undefined && <del><bdi>{variant.compareAt} EGP</bdi></del>}</span>
            <span>{tr('Stock')}: {variant.stock === null ? admin.unlimited : variant.stock ?? 0}</span>
          </li>)}</ul>
          {blockers.length > 0 && <section className="admin-creation-requirements" aria-labelledby="creation-requirements-title">
            <h3 id="creation-requirements-title">{tr('To publish, complete these items')}</h3>
            <ul>{blockers.flatMap(check => check.key === 'Required product details are complete' && needsDetails.length
              ? needsDetails.map(problem => <li key={problem}>{requirementText(problem)} {isOptionRequirement(problem)
                ? <Button type="button" className="secondary" onClick={() => showStep(2)}>{tr('Fix options')}</Button>
                : <Button type="submit" value="draft" className="secondary">{tr('Save draft and complete details')}</Button>}</li>)
              : [<li key={check.key}>{tr(check.key)} {check.key.includes('Demo fixtures') ? null :
                check.key.toLowerCase().includes('option') ? <Button type="button" className="secondary" onClick={() => showStep(2)}>{tr('Fix options')}</Button> :
                  check.key.includes('Health & Wellness') || check.key.includes('Vitamin C') || check.key.includes('description') ?
                    <Button type="submit" value="draft" className="secondary">{tr('Save draft and complete details')}</Button> :
                    <Button type="button" className="secondary" onClick={() => showStep(1)}>{tr('Fix product basics')}</Button>}</li>])}</ul>
          </section>}
        </section>}
        {notice && <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : undefined}>{notice}</p>}
        {visibleIssues.length > 0 && <section className="creation-errors" aria-label={tr('Fields needing attention')}>
          <h3 aria-live="polite">{tr('Check these fields')} ({visibleIssues.length})</h3>
          <ul>{visibleIssues.map(issue => <li key={issue.path}>
            <button type="button" onClick={() => focusFieldIssue(issue.path)}>{fieldName(issue.path)}</button>
            {!issue.message.includes(fieldName(issue.path)) && <> · {issue.message}</>}
          </li>)}</ul>
        </section>}
        <footer className="admin-creation-actions">
          {creationStep > 1 ? <Button type="button" variant="secondary" disabled={locked}
            onClick={() => showStep(creationStep === 3 ? 2 : 1)}>{tr('Back')}</Button> : <span />}
          {creationStep < 3 && <button type="submit" hidden value="continue" disabled={locked} />}
          <Button type="submit" value="draft" variant="secondary" loading={saving === 'draft'} disabled={saveDisabled}>
            {tr(isNew || !product.active ? 'Save as draft' : 'Save changes')}
          </Button>
          {creationStep < 3 ? <Button type="button" disabled={locked} onClick={continueCreation}>{tr('Continue')}</Button> :
            role === 'owner' && !product.demoFixture && <Button type="submit" value="publish" loading={saving === 'publish'} disabled={publishDisabled}>{tr('Publish product')}</Button>}
        </footer>
      </form>
    </AdminFieldIssues.Provider>
  }
  return <AdminFieldIssues.Provider value={fieldIssues}>
    {pendingNavigation && <ConfirmDialog initiallyOpen title={t('Discard unsaved changes?', 'هل تريد تجاهل التغييرات غير المحفوظة؟')}
      description={tr('You have unsaved catalog changes. Leave this page and discard them?')}
      dir={locale === 'ar' ? 'rtl' : 'ltr'} confirmLabel={t('Discard', 'تجاهل')} cancelLabel={t('Keep editing', 'متابعة التعديل')}
      onDismiss={() => setPendingNavigation(undefined)} onConfirm={() => { setChangedBeforeSave(false); router.push(pendingNavigation) }}>{() => null}</ConfirmDialog>}
    <form className="admin-editor admin-product-form admin-record-form stack" noValidate onSubmit={save} onChange={event => {
      const path = fieldPathFrom(event)
      if (!path) return
      const remaining = clearFieldIssuesForPath(fieldIssues, path)
      if (remaining.length !== fieldIssues.length) {
        setFieldIssues(remaining)
        setNotice(tr('Field updated. Save again to check the remaining values.'))
      }
    }} aria-busy={busy}>
      {heading && <AdminEditorHeader heading={heading} submitLabel={product.active ? admin.save : tr('Save draft')}
        busy={busy} disabled={pendingUploads > 0}
        extraAction={role === 'owner' && !persisted?.product.active && !product.demoFixture &&
          <Button type="submit" value="publish" loading={busy} disabled={pendingUploads > 0}>{tr('Publish product')}</Button>} />}
      {wellness(product, context) && <aside className="admin-note">
        <p>{tr(admin.auditHint)}</p>
        {entry.version > 0 && <Link href={'/admin/verification/' + encodeURIComponent(product.slug)}>{tr('Open Health & Wellness review')}</Link>}
      </aside>}
      <section className="panel stack"><h2>{tr('Product readiness')}</h2>
        {persisted?.product.active && storefrontVisible
          ? <a href={pathFor(locale, '/products/' + encodeURIComponent(product.slug))}>{tr('View on storefront')}</a>
          : <p>{persisted?.product.active
            ? tr('Storefront listing is unavailable. Check that the category and department are active.')
            : tr('Drafts stay in the dashboard. Publish a ready product to show it in the store.')}</p>}
        <p role="status">{readiness.ready ? tr('Ready for commercial publication') : tr('Not ready for commercial publication')}</p>
        <ul>{readiness.checks.map(check => <li key={check.key}>{check.ready ? '✓' : '○'} {tr(check.key)} {!check.ready && !check.key.includes('Demo fixtures') && <Button type="button" className="secondary" onClick={() => { if (check.key.includes('Health & Wellness')) { router.push('/admin/verification/' + encodeURIComponent(product.slug)); return } const target = check.key.toLowerCase().includes('vitamin c') ? 'product.variants.0.vitaminCReview' : check.key.toLowerCase().includes('image') ? 'product.images.0.url' : check.key.includes('options') ? 'product.variants.0.' + (product.variants.some(item => item.active) ? 'price' : 'active') : check.key.includes('Required product details') ? 'product.attributes.' + (missingAttributes[0] ?? '') : check.key.toLowerCase().includes('brand') ? 'product.brand' : check.key.includes('description') ? 'product.description.en' : 'product.title.en'; if (target.startsWith('product.variants.') && product.variants[0]) setEditingVariant(product.variants[0].id); requestAnimationFrame(() => { const field = document.querySelector<HTMLElement>(`[data-field-path="${target}"]`); field?.focus(); field?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }) }}>{tr('Fix this')}</Button>}</li>)}</ul>



      </section>
      <fieldset className="stack"><legend>{tr('Basic information')}</legend>
        <div className="controls admin-product-identity-grid">
          {entry.version > 0 && <AdminField label={admin.slug} fieldPath="product.slug" required><input dir="ltr" value={product.slug} readOnly /></AdminField>}
          <AdminField label={admin.category} fieldPath="product.category" required><select value={product.category} disabled={role !== 'owner' && entry.version > 0} onChange={event => {
            const category = event.target.value
            const next = definitions[category]
            if (next) update({ category, type: next.defaultType ?? Object.keys(next.types)[0] })
          }}>
            {Object.entries(definitions).map(([code, category]) => <option key={code} value={code}>{category.label[locale]}</option>)}
          </select></AdminField>
          {Object.keys(definition.types).length > 1 && <AdminField label={admin.type} fieldPath="product.type" required><select value={product.type} onChange={event => update({ type: event.target.value })}>
            {Object.entries(definition.types).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
          </select></AdminField>}
          <AdminField label={admin.brand} fieldPath="product.brand"><select value={product.brand ?? ''} disabled={Boolean(product.demoFixture)}
            onChange={event => update({ brand: event.target.value || undefined })}>
            <option value="">{admin.none}</option>
            {product.brand && !brands.some(brand => brand.slug === product.brand) &&
              <option value={product.brand} disabled>{product.brand}</option>}
            {brands.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name[locale]}</option>)}
          </select></AdminField>
        </div>
      </fieldset>
      <fieldset className="stack"><legend>{tr('Product name and description')}</legend>
        {(['title', 'description'] as const).map(field => <Bilingual key={field} fieldPath={`product.${field}`} label={admin[field]} value={product[field]} long={field === 'description'}
          onChange={value => update({ [field]: value, ...(field === 'title' && entry.version === 0 ? { slug: slugFromTitle(value.en) || `product-${product.id.slice(0, 8)}` } : {}) })} />)}
      </fieldset>
      <details className="admin-optional-details"><summary>{tr('Additional product details (optional)')}</summary><div className="stack">
        {localizedFields.filter(field => field !== 'title' && field !== 'description').map(field => <Bilingual key={field} fieldPath={`product.${field}`} label={admin[field]} value={product[field]} long={field !== 'subtitle' && field !== 'badge'} onChange={value => update({ [field]: value })} />)}
        {product.category === 'body-moisturizers' && (['texture', 'skinFeel', 'intendedUse'] as const).map(field => <Bilingual key={field} fieldPath={`product.${field}`} label={admin[field]} value={product[field]} onChange={value => update({ [field]: value })} />)}
        <AdminField label={admin.country} fieldPath="product.country"><input value={product.country ?? ''} onChange={event => update({ country: event.target.value || undefined })} /></AdminField>
        <NumberField fieldPath="product.sortOrder" label={admin.order} value={product.sortOrder} onChange={sortOrder => update({ sortOrder: sortOrder ?? 0 })} />
      </div></details>
        <fieldset className="controls"><legend>{admin.attributes}</legend>
          {definition.required.map(code =>
            <AttributeInput key={code} fieldPath={`product.attributes.${code}`} code={code} definition={context.attributes[code]} value={product.attributes[code]} required={definition.required.includes(code)} change={value => {
              const attributes = { ...product.attributes }
              if (value === undefined) delete attributes[code]
              else attributes[code] = value
              update({ attributes })
            }} />)}
        </fieldset>
        {optionalAttributes.length > 0 && <details><summary>{tr('Optional category details')}</summary><div className="controls">
          {optionalAttributes.map(code => <AttributeInput key={code} fieldPath={`product.attributes.${code}`} code={code} definition={context.attributes[code]} value={product.attributes[code]} required={false} change={value => {
            const attributes = { ...product.attributes }
            if (value === undefined) delete attributes[code]
            else attributes[code] = value
            update({ attributes })
          }} />)}
        </div></details>}
        {Object.keys(product.attributes).filter(code => !relevantAttributes.includes(code)).map(code =>
          <Button type="button" key={code} variant="secondary" onClick={() => {
            const attributes = { ...product.attributes }
            delete attributes[code]
            update({ attributes })
          }}>{admin.remove} <bdi>{code}</bdi></Button>)}
        <fieldset className="row"><legend>{admin.goals}</legend>
          {Object.entries(goals).map(([code, label]) => <label className="inline" key={code}>
            <input type="checkbox" checked={product.goals.includes(code)} onChange={event => update({
              goals: event.target.checked ? [...product.goals, code] : product.goals.filter(goal => goal !== code),
            })} />{label[locale]}
          </label>)}
        </fieldset>
        <fieldset className="row"><legend>{tr('Visibility and merchandising')}</legend>
          {(['featured', 'imported', 'vegan', ...(role === 'owner' && (persisted?.product.active || product.demoFixture) ? ['active'] as const : [])] as const).map(field => <label className="inline" key={field}>
            <input type="checkbox" checked={Boolean(product[field])} disabled={field === 'active' && !product.active && !readiness.ready} onChange={event => update(field === 'active' ? { active: event.target.checked, status: event.target.checked ? 'active' : 'inactive' } : { [field]: event.target.checked })} />
            {admin[field === 'active' ? 'published' : field]}
          </label>)}
        </fieldset>
        {role === 'owner' && product.status === 'archived' && !product.demoFixture && <Button type="button" variant="secondary" onClick={() =>
          update({ status: 'inactive', active: false })}>
          {t('Restore product', 'استعادة المنتج')}
        </Button>}
        {definition.serving && <fieldset className="stack"><legend>{tr('Shared label information')}</legend>
          <Bilingual fieldPath="product.servingSize" label={admin.servingSize} value={product.servingSize} onChange={servingSize => update({ servingSize: servingSize.en || servingSize.ar ? servingSize : undefined })} />
          <NumberField fieldPath="product.servings" label={admin.servings} value={product.servings} onChange={servings => update({ servings })} />
          <FactsEditor fieldPrefix="product.facts" value={product.facts} change={facts => update({ facts })} />
        </fieldset>}
        <fieldset className="stack"><legend>{tr('Product media')}</legend><ImagesEditor fieldPrefix="product.images" value={product.images} canUpload={role === 'owner'} disabled={busy} onUploadChange={trackUpload} change={images => update({ images })} /></fieldset>
        {fieldIssues.length > 0 && <section className="admin-note" aria-label={tr('Fields needing attention')}>
          <h2>{tr('Check these fields')}</h2>
          <ul>{fieldIssues.map((issue, index) => <li key={`${issue.path}-${index}`}>
            <Button type="button" className="secondary" onClick={event => {
              const controls = Array.from(event.currentTarget.form?.querySelectorAll<HTMLElement>('[data-field-path]') ?? [])
              const field = controls.find(control => fieldPathMatchesIssue(issue.path, control.dataset.fieldPath ?? ''))
              const variantIndex = /^product\.variants\.(\d+)\./.exec(issue.path)?.[1]
              if (variantIndex !== undefined) setEditingVariant(product.variants[Number(variantIndex)]?.id)
              requestAnimationFrame(() => { field?.focus(); field?.scrollIntoView({ behavior: 'smooth', block: 'center' }) })
            }}>{translateAdminPath(locale, issue.path)}</Button>: {tr(issue.message)}
          </li>)}</ul>
        </section>}
        <div id="variant-create"><CatalogSection title={admin.variants} create={busy || pendingUploads > 0 ? undefined : () => {
          const variant = draftVariant()
          update({ variants: [...product.variants, variant] })
          setEditingVariant(variant.id)
        }}>
          {dirty && Boolean(persisted?.product.variants.length) && <p className="admin-note">
            {t('Save your changes before deleting a saved variant.', 'احفظ تغييراتك قبل حذف متغير محفوظ.')}
          </p>}
          <CatalogTable title={admin.variants} rows={product.variants} identify={variant => variant.id} name={variant => <bdi>{localized(variant.label, locale) || (variant.pack?.amount ? `${variant.pack.amount} ${variant.pack.unit ?? ''}` : tr('Default option'))}</bdi>}
            headers={[admin.price, admin.stock]} cells={variant => [variant.price ?? '—', variant.stock === null ? admin.unlimited : variant.stock ?? '—']}
            filter={(variant, needle) => `${variant.label?.en ?? ''} ${variant.label?.ar ?? ''} ${variant.pack?.amount ?? ''} ${variant.pack?.unit ?? ''}`.toLocaleLowerCase().includes(needle)}
            actions={variant => {
              const saved = persisted?.product.variants.some(row => row.id === variant.id)
              const related = t('Order references', 'ارتباطات الطلبات') + ' (' + (history[variant.id]?.orders ?? 0) + ') · ' +
                t('Verification records', 'سجلات التحقق') + ' (' + ((history[variant.id]?.approvals ?? 0) + Number(Boolean(variant.vitaminCReview))) + ')'
              const remove = saved ? (role === 'owner' && !product.demoFixture && !dirty ? () => removeSavedVariant(variant.id) : undefined)
                : () => update({ variants: product.variants.filter(row => row.id !== variant.id) })
              return <CatalogActions kind="variant" name={localized(variant.label, locale) || (variant.pack?.amount ? `${variant.pack.amount} ${variant.pack.unit ?? ''}` : tr('Default option'))}
                related={saved ? related : t('This variant has not been saved.', 'لم يُحفظ هذا المتغير بعد.')}
                edit={() => { setEditingVariant(variant.id); requestAnimationFrame(() => document.getElementById(variant.id)?.scrollIntoView({ block: 'nearest' })) }}
                remove={busy || pendingUploads > 0 ? undefined : remove}
                details={<CatalogDetails fields={[[admin.price, variant.price], [admin.compareAt, variant.compareAt],
                  [admin.stock, variant.stock === null ? admin.unlimited : variant.stock], [t('History', 'السجل'), saved ? related : undefined]]} />} />
            }} />
        </CatalogSection></div>
        {product.variants.map((variant, variantIndex) => <div id={variant.id} hidden={editingVariant !== variant.id} className="admin-variant" key={variant.id}><VariantEditor fieldPrefix={`product.variants.${variantIndex}`} variant={variant} product={product} canUpload={role === 'owner'}
          mediaBusy={busy} onUploadChange={trackUpload} context={context} canArchive={role === 'owner' && !product.demoFixture && Boolean(persisted?.product.variants.some(row => row.id === variant.id))}
          change={patch => update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, ...patch } : item) }))}
          reviewBlocked={busy || pendingUploads > 0 || dirty || !persisted?.product.variants.some(item => item.id === variant.id)}
          reviewVitaminC={role === 'owner' && !product.demoFixture ? approved => { void reviewVitaminC(variant.id, approved) } : undefined} /></div>)}
      <div className="admin-save">
        <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : undefined}>{notice || (dirty ? tr('Unsaved changes') : '')}</p>
        <div className="row">
          {!heading && <Button type="submit" loading={busy} disabled={pendingUploads > 0}>{busy ? tr('Saving…') : admin.save}</Button>}
          {!heading && !persisted?.product.active && !product.demoFixture &&
            <Button type="submit" value="publish" loading={busy} disabled={pendingUploads > 0}>{tr('Publish product')}</Button>}
        </div>
      </div>
    </form></AdminFieldIssues.Provider>
}
