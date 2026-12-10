'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { ConfirmDialog } from '@/components/shared/confirm-dialog'
import { productTemplates } from '@/config/product-templates'
import type { AdminArea } from '@/config/admin-areas'
import { AdminRecords } from './records'
import { AdminEditorHeader, AdminEditorSection, type AdminEditorTitle } from './editor-ui'
import { Pagination } from './pagination'
import { AdminConfirmAction, AdminRowActions, AdminRowLink, AdminTableSearch } from './table-ui'
import { IconAction } from '@/components/store/icons'
import { attributes, categories, flavorLabels, goals, productForms } from '@/config/catalog'
import { wellness } from '@/lib/catalog/rules'
import { pathFor } from '@/lib/catalog/copy'
import { catalogEditorSchemas, publicationCopyInput } from '@/lib/catalog/editor-schemas'
import { demoImagePath } from '@/lib/media/constants'
import { publicationReadiness } from '@/lib/catalog/readiness'
import type { Copy, Product, Role, TaxonomyRecord, Variant, Verification } from '@/lib/catalog/types'
import { AdminField, AdminFieldIssues, AttributeInput, Bilingual, emptyCopy, FactsEditor, ImagesEditor, NumberField } from './fields'
import { admin as englishAdmin, evidenceLabels, request } from './shared'
import { translateAdmin, translateAdminError, translateAdminPath } from './copy'
import { useAdminCopy, useAdminLabels, useAdminLocale, useAdminText } from './navigation'
import { AdminRequestError, clearFieldIssuesForPath, editorFieldIssues, editorValidationOptions, fieldPathMatchesIssue, type FieldIssue } from './validation'

const { brandInput, saveInput, taxonomyInput } = catalogEditorSchemas(demoImagePath)

function fieldPathFrom(event: FormEvent<HTMLFormElement>) {
  return event.target instanceof HTMLElement ? event.target.dataset.fieldPath : undefined
}

export type Saved = { product: Product; version: number }
type Review = Verification & { current: boolean; reviewVersion: string }
type Entry = Saved & { verification?: Review[] }
type EditVariant = Omit<Variant, 'pack' | 'price' | 'stock'> & {
  pack: Partial<Variant['pack']>; price?: number; stock?: number | null
}
type EditProduct = Omit<Product, 'variants'> & { variants: EditVariant[] }
type EditEntry = Omit<Entry, 'product'> & { product: EditProduct }
type Brand = { slug: string; name: Copy }
type Evidence = Record<keyof typeof evidenceLabels, string> & { expiresOn: string }
const blankEvidence: Evidence = { classification: '', authorization: '', labelReference: '', warnings: '', allowedClaims: '', channelEvidence: '', extraEvidence: '', expiresOn: '' }

function draftVariant(): EditVariant {
  return { id: crypto.randomUUID(), sku: '', pack: {}, price: undefined, stock: undefined,
    images: [], sortOrder: 0, active: false }
}

function missingVariantFields(variant: EditVariant) {
  return [
    !variant.sku.trim() && englishAdmin.sku,
    (!(variant.pack.amount && variant.pack.amount > 0) || !variant.pack.unit) && 'exact pack amount and unit',
    variant.price === undefined && englishAdmin.price,
    variant.stock === undefined && 'confirmed stock',
  ].filter((value): value is string => typeof value === 'string')
}

function draft(template?: (typeof productTemplates)[number]): Entry {
  const category = template?.category ?? 'protein-powders'
  return {
    version: 0,
    product: { id: crypto.randomUUID(), slug: template?.type ?? '', category, type: template?.type ?? Object.keys(categories[category].types)[0],
      title: template?.title ?? emptyCopy, description: emptyCopy,
      attributes: {}, facts: [], images: [], goals: [], featured: false, imported: false, sortOrder: 0, active: false,
      createdAt: new Date().toISOString(), variants: [] },
  }
}

function Checklist({ category, values, role, notify }: { category: string; values: string[]; role: Role; notify: (message: string) => void }) {
  const admin = useAdminLabels()
  const locale = useAdminLocale()
  const [selected, setSelected] = useState(values)
  const [busy, setBusy] = useState(false)
  if (role !== 'owner' || !categories[category].optional.length) return null
  async function save() {
    setBusy(true)
    try {
      await request('/categories/' + category + '/attributes', 'PUT', { optionalAttributes: selected })
      notify(admin.saved)
    } catch (error) { notify(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed) }
    finally { setBusy(false) }
  }
  return <fieldset className="row"><legend>{categories[category].label[locale]}</legend>
    {categories[category].optional.map(code => <label className="inline" key={code}>
      <input type="checkbox" checked={selected.includes(code)} onChange={event =>
        setSelected(event.target.checked ? [...selected, code] : selected.filter(value => value !== code))} />{attributes[code].label[locale]}
    </label>)}
    <Button type="button" variant="secondary" loading={busy} onClick={save}>{admin.apply}</Button>
  </fieldset>
}

function BrandForm({ initial, heading }: { initial?: Brand; heading?: AdminEditorTitle }) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const router = useRouter()
  const [brand, setBrand] = useState<Brand>(initial ?? { slug: '', name: emptyCopy })
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [issues, setIssues] = useState<FieldIssue[]>([])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const parsed = brandInput.safeParse(brand, editorValidationOptions(locale))
    if (!parsed.success) {
      setIssues(editorFieldIssues(parsed.error.issues))
      setNotice(tr('Check these fields'))
      return
    }
    setIssues([])
    setBusy(true)
    try {
      await request('/brands', 'PUT', parsed.data)
      setNotice(admin.saved)
      if (!initial) router.replace('/admin/brands/' + encodeURIComponent(parsed.data.slug))
    } catch (error) {
      if (error instanceof AdminRequestError) setIssues(error.fieldIssues)
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    }
    finally { setBusy(false) }
  }
  return <AdminFieldIssues.Provider value={issues}><form className="stack admin-editor admin-record-form" noValidate onSubmit={save}
    onChange={event => {
      const path = fieldPathFrom(event)
      if (path) setIssues(current => clearFieldIssuesForPath(current, path))
    }} aria-busy={busy}>
    {heading && <AdminEditorHeader heading={heading} submitLabel={initial ? admin.save : translateAdmin(locale, 'Create')} busy={busy} />}
    <AdminEditorSection title={tr('Brand information')}>
      <AdminField label={tr('Brand slug')} fieldPath="slug" required>
        <input dir="ltr" readOnly={Boolean(initial)} value={brand.slug} onChange={event => setBrand({ ...brand, slug: event.target.value })} />
      </AdminField>
      <Bilingual label={admin.brandName} fieldPath="name" required value={brand.name} onChange={name => setBrand({ ...brand, name })} />
    </AdminEditorSection>
    {!heading && <Button type="submit" loading={busy}>{admin.save}</Button>}
    <p role="status">{notice}</p>
  </form></AdminFieldIssues.Provider>
}

function Brands({ initial, canDelete }: { initial: Brand[]; canDelete: boolean }) {
  const tr = useAdminText()
  const locale = useAdminLocale()
  const router = useRouter()
  const recordsCopy = useAdminCopy().records
  const admin = useAdminLabels()
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const pageSize = 25
  const search = query.trim().toLocaleLowerCase()
  const filteredBrands = initial.filter(item =>
    [item.name.en, item.name.ar, item.slug].some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredBrands.length / pageSize))
  const pageBrands = filteredBrands.slice((page - 1) * pageSize, page * pageSize)
  async function remove(item: Brand) {
    setNotice('')
    try {
      await request('/brands/' + encodeURIComponent(item.slug), 'DELETE')
      router.refresh()
    } catch (error) {
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    }
  }
  if (initial.length === 0) return <p className="panel" role="status">{recordsCopy.noBrands}</p>
  return <div className="stack">
    {notice && <p role="status">{notice}</p>}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
        onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <span className="admin-table-count">{new Intl.NumberFormat(locale).format(filteredBrands.length)}</span>
    </div>
    {filteredBrands.length === 0 ? <p className="panel" role="status">{recordsCopy.noMatches}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={tr('Brands')}>
      <table><caption>{tr('Brands')}</caption><thead><tr><th scope="col">{admin.brandName} ({admin.english})</th>
        <th scope="col">{admin.brandName} ({admin.arabic})</th><th scope="col">{admin.slug}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pageBrands.map(item => <tr key={item.slug}>
          <th scope="row">{item.name.en}</th><td dir="rtl">{item.name.ar}</td><td><bdi>{item.slug}</bdi></td>
          <td><AdminRowActions label={tr('More actions')}>
            <AdminRowLink icon="edit" href={'/admin/brands/' + encodeURIComponent(item.slug)}
              label={tr('Edit') + ' ' + item.name[locale]} text={tr('Edit')} />
            {canDelete && <AdminConfirmAction label={tr('Delete')} title={tr('Delete brand?')}
              description={tr('Brands referenced by products cannot be deleted. Reassign or remove those products first.')}
              confirmLabel={tr('Delete')} cancelLabel={tr('Cancel')} dir={locale === 'ar' ? 'rtl' : 'ltr'}
              onConfirm={() => remove(item)} />}
          </AdminRowActions></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredBrands.length > 0 && <Pagination page={page} pageCount={pageCount} previous={recordsCopy.previous} next={recordsCopy.next}
      label={recordsCopy.pages} onPageChange={setPage} />}
  </div>
}

function VerificationEditor({ variant, record, role, reload }: { variant: Variant; record?: Review; role: Role; reload: () => Promise<void> }) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const [evidence, setEvidence] = useState<Evidence>(() => record ? {
    classification: record.classification, authorization: record.authorization, labelReference: record.labelReference,
    warnings: record.warnings, allowedClaims: record.allowedClaims, channelEvidence: record.channelEvidence,
    extraEvidence: record.extraEvidence ?? '', expiresOn: record.expiresOn ?? '',
  } : blankEvidence)
  const [message, setMessage] = useState('')
  const endpoint = '/variants/' + variant.id
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await request(endpoint + '/verification', 'PUT', { ...evidence, expiresOn: evidence.expiresOn || undefined })
      await reload()
      setMessage(admin.updatedEvidence)
    } catch (error) { setMessage(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed) }
  }
  async function review(outcome: 'approved' | 'rejected') {
    if (!record) return
    try {
      await request(endpoint + '/review', 'POST', { outcome, fingerprint: record.fingerprint, reviewVersion: record.reviewVersion })
      await reload()
      setMessage(admin.updatedEvidence)
    } catch (error) { setMessage(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed) }
  }
  if (record?.fixture) return <section className="panel stack">
    <h3>{admin.verification} · {variant.sku}</h3>
    <p>{tr('Development-only regulatory fixture. No commercial or regulatory approval was granted.')}</p>
    <p>{record.classification} · {record.current ? tr('Current for demo only') : tr('Inactive or stale fixture')}</p>
  </section>
  return <section className="panel stack">
    <h3>{admin.verification} · {variant.sku}</h3>
    <p>{record ? admin[record.status] : admin.draft}{record?.status === 'approved' && !record.current ? ' · ' + admin.stale : ''}</p>
    <form className="controls" onSubmit={submit}>
      {(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>).map(field => <label key={field}>{tr(evidenceLabels[field])}
        <textarea value={evidence[field]} required={field !== 'extraEvidence'} onChange={event => setEvidence({ ...evidence, [field]: event.target.value })} />
      </label>)}
      <label>{tr('Evidence expiry date')}<input type="date" value={evidence.expiresOn} onChange={event => setEvidence({ ...evidence, expiresOn: event.target.value })} /></label>
      <Button type="submit">{admin.evidence}</Button>
    </form>
    {role === 'owner' && record && <>
      <dl>{(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>).map(field =>
        <div key={field}><dt>{tr(evidenceLabels[field])}</dt><dd>{record[field]}</dd></div>)}</dl>
      <div className="row">
        <Button type="button" onClick={() => review('approved')} disabled={record.current}>{admin.approve}</Button>
        <Button type="button" className="secondary" onClick={() => review('rejected')}>{admin.reject}</Button>
      </div>
    </>}
    <p role="status">{message}</p>
  </section>
}

function VariantEditor({ variant, product, change, remove, reviewVitaminC, reviewBlocked, fieldPrefix, canUpload, mediaBusy, onUploadChange }: {
  variant: EditVariant; product: EditProduct; change: (patch: Partial<EditVariant>) => void; remove?: () => void;
  reviewVitaminC?: (approved: boolean) => void; reviewBlocked: boolean; fieldPrefix: string; canUpload: boolean;
  mediaBusy: boolean; onUploadChange: (uploading: boolean) => void;
}) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const patch = change
  const missing = missingVariantFields(variant)
  const vitaminEvidence = variant.vitaminCEvidence ?? { form: emptyCopy, concentration: 0, stabilityReference: '', claimsReference: '' }
  return <fieldset className="stack"><legend>{admin.variant} {variant.sku}</legend>
    {missing.length > 0 && <p className="admin-note">{tr('Missing information')} · {missing.map(tr).join('، ')}</p>}
    <div className="controls">
      <AdminField label={admin.sku} fieldPath={`${fieldPrefix}.sku`} required><input value={variant.sku} onChange={event => patch({ sku: event.target.value })} /></AdminField>
      <NumberField required fieldPath={`${fieldPrefix}.pack.amount`} label={admin.pack} value={variant.pack.amount} step="any" onChange={amount => patch({ pack: { ...variant.pack, amount } })} />
      <AdminField label={admin.unit} fieldPath={`${fieldPrefix}.pack.unit`} required><select value={variant.pack.unit ?? ''} onChange={event => patch({ pack: { ...variant.pack, unit: (event.target.value || undefined) as EditVariant['pack']['unit'] } })}>
        <option value="">{admin.choose}</option>
        {['g', 'kg', 'mL', 'L', 'count'].map(unit => <option key={unit}>{unit}</option>)}
      </select></AdminField>
      <NumberField fieldPath={`${fieldPrefix}.packCount`} label={admin.packCount} value={variant.packCount} onChange={packCount => patch({ packCount })} />
      {categories[product.category].flavor && <label>{admin.flavor}<select value={variant.flavor ?? ''} onChange={event => patch({ flavor: event.target.value || undefined })}>
        <option value="">{admin.choose}</option>
        {Object.entries(flavorLabels).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
      </select></label>}
      <NumberField required fieldPath={`${fieldPrefix}.price`} label={admin.price} value={variant.price} onChange={price => patch({ price })} />
      <NumberField fieldPath={`${fieldPrefix}.compareAt`} label={admin.compareAt} value={variant.compareAt} onChange={compareAt => patch({ compareAt })} />
      <NumberField required={variant.stock !== null} fieldPath={`${fieldPrefix}.stock`} label={admin.stock} value={variant.stock ?? undefined} onChange={stock => patch({ stock })} />
      <NumberField fieldPath={`${fieldPrefix}.sortOrder`} label={admin.order} value={variant.sortOrder} onChange={sortOrder => patch({ sortOrder: sortOrder ?? 0 })} />
      <label>{admin.bestBefore}<input data-field-path={`${fieldPrefix}.bestBefore`} type="date" value={variant.bestBefore ?? ''} onChange={event => patch({ bestBefore: event.target.value || undefined })} /></label>
      <label className="inline"><input type="checkbox" checked={variant.stock === null} onChange={event => patch({ stock: event.target.checked ? null : undefined })} />{admin.unlimited}</label>
      <label className="inline"><input type="checkbox" checked={variant.active} disabled={!variant.active && missing.length > 0} onChange={event => patch({ active: event.target.checked })} />{admin.active}</label>
    </div>
    {categories[product.category].department === 'personal-care' &&
      <Bilingual fieldPath={`${fieldPrefix}.scent`} label={admin.scent} value={variant.scent} onChange={scent => patch({ scent: scent.en || scent.ar ? scent : undefined })} />}
    {categories[product.category].serving && <>
      <Bilingual fieldPath={`${fieldPrefix}.servingSize`} label={admin.servingSize} value={variant.servingSize} onChange={servingSize => patch({ servingSize: servingSize.en || servingSize.ar ? servingSize : undefined })} />
      <NumberField fieldPath={`${fieldPrefix}.servings`} label={admin.servings} value={variant.servings} onChange={servings => patch({ servings })} />
      <label className="inline"><input type="checkbox" checked={!variant.facts} onChange={event => patch({ facts: event.target.checked ? undefined : [...product.facts] })} />{admin.inherit}</label>
      {variant.facts && <FactsEditor fieldPrefix={`${fieldPrefix}.facts`} value={variant.facts} change={facts => patch({ facts })} />}
    </>}
    {product.type === 'vitamin-c' && <fieldset className="stack"><legend>{admin.vitaminC}</legend>
      <Bilingual fieldPath={`${fieldPrefix}.vitaminCEvidence.form`} label={admin.form} value={vitaminEvidence.form} onChange={form => patch({ vitaminCEvidence: { ...vitaminEvidence, form } })} />
      <NumberField fieldPath={`${fieldPrefix}.vitaminCEvidence.concentration`} label={admin.concentration} value={vitaminEvidence.concentration} step="any" onChange={concentration => patch({ vitaminCEvidence: { ...vitaminEvidence, concentration: concentration ?? 0 } })} />
      <label>{admin.stability}<input data-field-path={`${fieldPrefix}.vitaminCEvidence.stabilityReference`} value={vitaminEvidence.stabilityReference} onChange={event => patch({ vitaminCEvidence: { ...vitaminEvidence, stabilityReference: event.target.value } })} /></label>
      <label>{admin.claims}<input data-field-path={`${fieldPrefix}.vitaminCEvidence.claimsReference`} value={vitaminEvidence.claimsReference} onChange={event => patch({ vitaminCEvidence: { ...vitaminEvidence, claimsReference: event.target.value } })} /></label>
      <p className="admin-note">{product.demoFixture ? tr('Development example. Public Vitamin C claims are withheld.') :
        reviewBlocked ? tr('Save SKU changes before reviewing this evidence.') :
          variant.vitaminCReview ? tr('Approved for public display for this SKU.') : tr('Awaiting owner review. Check the exact SKU label and both supporting references before approving.')}</p>
      {reviewVitaminC && <Button type="button" className="secondary" disabled={reviewBlocked} onClick={() => reviewVitaminC(!variant.vitaminCReview)}>
        {variant.vitaminCReview ? tr('Withdraw Vitamin C approval') : tr('Approve Vitamin C for this SKU')}
      </Button>}
    </fieldset>}
    <ImagesEditor fieldPrefix={`${fieldPrefix}.images`} value={variant.images} canUpload={canUpload} disabled={mediaBusy} onUploadChange={onUploadChange} change={images => patch({ images })} />
    {remove && <ConfirmDialog dir={locale === 'ar' ? 'rtl' : 'ltr'}
      title={tr('Remove this unsaved variant from the product?')} confirmLabel={admin.remove}
      cancelLabel={tr('Cancel')} onConfirm={remove}>
      {open => <IconAction icon="remove" label={`${admin.remove} ${admin.variant} ${variant.sku}`.trim()}
        text={admin.remove} tooltip={false} variant="destructive" onClick={open} />}
    </ConfirmDialog>}
  </fieldset>
}

function TaxonomyEditor({ initial, canUpload, heading }: { initial: TaxonomyRecord; canUpload: boolean; heading?: AdminEditorTitle }) {
  const locale = useAdminLocale()
  const admin = useAdminLabels()
  const tr = useAdminText()
  const [item, setItem] = useState(initial)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [issues, setIssues] = useState<FieldIssue[]>([])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || uploading) return
    const parsed = taxonomyInput.safeParse(item, editorValidationOptions(locale))
    if (!parsed.success) {
      setIssues(editorFieldIssues(parsed.error.issues))
      setMessage(tr('Check these fields'))
      return
    }
    setIssues([])
    setBusy(true)
    try { await request('/taxonomy', 'PUT', parsed.data); setMessage(admin.saved) }
    catch (error) {
      if (error instanceof AdminRequestError) setIssues(error.fieldIssues)
      setMessage(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    }
    finally { setBusy(false) }
  }
  return <AdminFieldIssues.Provider value={issues}><form className="stack admin-editor admin-record-form" noValidate onSubmit={save}
    onChange={event => {
      const path = fieldPathFrom(event)
      if (path) setIssues(current => clearFieldIssuesForPath(current, path))
    }} aria-busy={busy}>
    {heading && <AdminEditorHeader heading={heading} submitLabel={admin.saveTaxonomy} busy={busy} disabled={uploading} />}
    <AdminEditorSection title={tr(item.kind === 'category' ? 'Category information' : 'Department information')}>
      <Bilingual label={admin.title} fieldPath="label" required value={item.label} onChange={label => setItem({ ...item, label })} />
      <Bilingual label={admin.description} fieldPath="intro" value={item.intro} long onChange={intro => setItem({ ...item, intro })} />
      <div className="admin-field-grid">
        <NumberField label={admin.order} fieldPath="sortOrder" required value={item.sortOrder} onChange={sortOrder => setItem({ ...item, sortOrder: sortOrder ?? 0 })} />
        <label className="inline"><input type="checkbox" checked={item.active} onChange={event => setItem({ ...item, active: event.target.checked })} />{admin.active}</label>
      </div>
    </AdminEditorSection>
    <AdminEditorSection title={tr('Cover image')}>
      <ImagesEditor fieldPrefix="image" single canUpload={canUpload} disabled={busy} onUploadChange={setUploading} value={item.image ? [item.image] : []} change={images => setItem(current => ({ ...current, image: images.at(-1) }))} />
    </AdminEditorSection>
    {!heading && <Button type="submit" loading={busy} disabled={uploading}>{admin.saveTaxonomy}</Button>}
    <p role="status">{message}</p>
  </form></AdminFieldIssues.Provider>
}

function TaxonomyTable({ items, kind, canDeactivate }: {
  items: TaxonomyRecord[]; kind: 'department' | 'category'; canDeactivate: boolean
}) {
  const locale = useAdminLocale()
  const admin = useAdminLabels()
  const tr = useAdminText()
  const router = useRouter()
  const records = useAdminCopy().records
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const pageSize = 10
  const search = query.trim().toLocaleLowerCase()
  const filteredItems = items.filter(item =>
    [item.code, item.label.en, item.label.ar].some(value => value.toLocaleLowerCase().includes(search)))
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize))
  const pageItems = filteredItems.slice((page - 1) * pageSize, page * pageSize)
  const base = kind === 'department' ? '/admin/departments/' : '/admin/categories/'
  async function deactivate(item: TaxonomyRecord) {
    setNotice('')
    try {
      await request('/taxonomy/' + kind + '/' + encodeURIComponent(item.code), 'DELETE')
      router.refresh()
    } catch (error) {
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    }
  }
  return <div className="stack">
    {notice && <p role="status">{notice}</p>}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={query}
        onChange={value => { setQuery(value); setPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <span className="admin-table-count">{new Intl.NumberFormat(locale).format(filteredItems.length)}</span>
    </div>
    {filteredItems.length === 0 ? <p className="panel" role="status">{records.noMatches}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={tr('Taxonomy records')}>
      <table>
        <caption className="visually-hidden">{tr('Taxonomy records')}</caption>
        <thead><tr><th scope="col">{admin.title}</th><th scope="col">{admin.order}</th><th scope="col">{tr('Status')}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pageItems.map(item => <tr key={item.code}>
          <th scope="row">{item.label[locale]}</th><td>{item.sortOrder}</td>
          <td><span className={'admin-chip ' + (item.active ? 'admin-chip-active' : '')}>{item.active ? admin.active : tr('Inactive')}</span></td>
          <td><AdminRowActions label={tr('More actions')}>
            <AdminRowLink icon="edit" href={base + encodeURIComponent(item.code)}
              label={tr('Edit') + ' ' + item.label[locale]} text={tr('Edit')} />
            {canDeactivate && item.active && <AdminConfirmAction label={tr('Deactivate')} title={tr('Deactivate this record?')}
              description={tr('This keeps the record but hides it from the storefront. You can reactivate it later.')}
              confirmLabel={tr('Deactivate')} cancelLabel={tr('Cancel')} dir={locale === 'ar' ? 'rtl' : 'ltr'}
              icon="minus" onConfirm={() => deactivate(item)} />}
          </AdminRowActions></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredItems.length > 0 && <Pagination page={page} pageCount={pageCount} previous={records.previous} next={records.next} label={records.pages} onPageChange={setPage} />}
  </div>
}

export function AdminCatalog({ initial, assignments, brands, tree, role, area, initialEntry, isNew, template, taxonomyRecord, brandRecord, attributeCategory, heading, storefrontVisible }: {
  storefrontVisible?: boolean
  heading?: AdminEditorTitle
  initial: Saved[]; assignments: Record<string, string[]>; brands: Brand[]; tree: TaxonomyRecord[]; role: Role;
  area: AdminArea | 'editor' | 'evidence' | 'taxonomy' | 'brand' | 'attribute'; initialEntry?: Entry; isNew: boolean; template?: string;
  taxonomyRecord?: TaxonomyRecord; brandRecord?: Brand; attributeCategory?: string;
}) {
  const admin = useAdminLabels()
  const tr = useAdminText()
  const locale = useAdminLocale()
  const pageCopy = useAdminCopy().records
  const routeCopy = useAdminCopy().routes
  const router = useRouter()
  const [options, setOptions] = useState(assignments)
  const [assignmentPage, setAssignmentPage] = useState(1)
  const [assignmentQuery, setAssignmentQuery] = useState('')
  const [entry, setEntry] = useState<EditEntry | undefined>(() => initialEntry ?? (isNew ? draft(productTemplates.find(item => item.type === template)) : undefined))
  const [persisted, setPersisted] = useState(initialEntry)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const [fieldIssues, setFieldIssues] = useState<FieldIssue[]>([])
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [pendingUploads, setPendingUploads] = useState(0)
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
      if (!window.confirm(translateAdmin(locale, 'You have unsaved catalog changes. Leave this page and discard them?'))) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', warn)
    document.addEventListener('click', guardNavigation, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('click', guardNavigation, true)
    }
  }, [dirty, locale])

  async function load(slug: string) {
    const saved = await request<Entry>('/products/' + encodeURIComponent(slug))
    setPersisted(saved)
    setEntry(saved)
  }
  function update(patch: Partial<EditProduct> | ((product: EditProduct) => Partial<EditProduct>)) {
    setDirty(true)
    setEntry(current => current && { ...current, product: { ...current.product, ...(typeof patch === 'function' ? patch(current.product) : patch) } })
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!entry || busy || pendingUploads) return
    const submitter = (event.nativeEvent as SubmitEvent).submitter
    const product = submitter instanceof HTMLButtonElement && submitter.value === 'publish'
      ? { ...entry.product, active: true } : entry.product
    const validationOptions = editorValidationOptions(locale)
    const parsed = saveInput.safeParse({ product, version: entry.version }, validationOptions)
    const copyResult = product.active && !persisted?.product.active && !product.demoFixture
      ? publicationCopyInput.safeParse(product, validationOptions) : undefined
    if (!parsed.success || copyResult?.success === false) {
      setFailed(true)
      setFieldIssues([
        ...(!parsed.success ? editorFieldIssues(parsed.error.issues) : []),
        ...(copyResult?.success === false ? editorFieldIssues(copyResult.error.issues, 'product') : []),
      ])
      setNotice(tr('Check these fields'))
      return
    }
    setBusy(true)
    setFailed(false)
    setFieldIssues([])
    setNotice('')
    try {
      const saved = await request<Saved>('/products', 'PUT', parsed.data)
      setEntry(saved)
      setPersisted(saved)
      setDirty(false)
      setNotice(admin.saved)
      if (isNew) router.replace('/admin/products/' + encodeURIComponent(saved.product.slug))
      else router.refresh()
    } catch (error) {
      setFailed(true)
      setFieldIssues(error instanceof AdminRequestError ? error.fieldIssues : [])
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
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
      setNotice(approved ? tr('Vitamin C evidence approved.') : tr('Vitamin C approval withdrawn.'))
    } catch (error) {
      setFailed(true)
      setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
    } finally { setBusy(false) }
  }
  const product = entry?.product
  const definition = product && categories[product.category]
  const localizedFields = ['title', 'description', 'subtitle', 'badge', 'ingredients', 'directions', 'warnings'] as const

  if (area === 'products' || area === 'inventory' || area === 'verification') {
    return <AdminRecords area={area} items={initial} tree={tree} role={role} />
  }
  if (area === 'brand') return <BrandForm initial={brandRecord} heading={heading} />
  if (area === 'taxonomy' && taxonomyRecord) return <TaxonomyEditor initial={taxonomyRecord} canUpload={role === 'owner'} heading={heading} />
  if (area === 'attribute' && attributeCategory) return <div className="stack admin-record-form">
    <p role="status">{notice}</p>
    <Checklist category={attributeCategory} values={options[attributeCategory] ?? []} role={role} notify={async message => {
      setNotice(message)
      if (message === admin.saved) {
        try {
          const config = await request<{ assignments: Record<string, string[]> }>('/catalog')
          setOptions(config.assignments)
        } catch { setNotice(tr('Assignments were saved. Refresh this page to load the latest settings.')) }
      }
    }} />
  </div>
  if (area === 'brands') return <Brands initial={brands} canDelete={role === 'owner'} />
  if (area === 'departments' || area === 'categories') return <TaxonomyTable items={tree
    .filter(item => item.kind === (area === 'departments' ? 'department' : 'category'))}
    kind={area === 'departments' ? 'department' : 'category'} canDeactivate={role === 'owner'} />
  if (area === 'attributes') {
    const categoryKeys = Object.keys(categories).filter(category => categories[category].optional.length > 0 &&
      tree.some(item => item.kind === 'category' && item.code === category))
    async function clearCategoryAssignments(category: string) {
      setNotice('')
      try {
        await request('/categories/' + encodeURIComponent(category) + '/attributes', 'DELETE')
        setOptions(current => ({ ...current, [category]: [] }))
        setNotice(admin.saved)
      } catch (error) {
        setNotice(error instanceof Error ? translateAdminError(locale, error.message) : admin.failed)
      }
    }
    const pageSize = 10
    const search = assignmentQuery.trim().toLocaleLowerCase()
    const filteredKeys = categoryKeys.filter(category =>
      [category, categories[category].label.en, categories[category].label.ar]
        .some(value => value.toLocaleLowerCase().includes(search)))
    const pageCount = Math.max(1, Math.ceil(filteredKeys.length / pageSize))
    const pageKeys = filteredKeys.slice((assignmentPage - 1) * pageSize, assignmentPage * pageSize)
    return <div className="stack">
    {notice && <p role="status">{notice}</p>}
    <div className="admin-table-toolbar">
      <AdminTableSearch label={tr('Search records')} placeholder={tr('Search records')} value={assignmentQuery}
        onChange={value => { setAssignmentQuery(value); setAssignmentPage(1) }} dir={locale === 'ar' ? 'rtl' : 'ltr'} />
      <span className="admin-table-count">{new Intl.NumberFormat(locale).format(filteredKeys.length)}</span>
    </div>
    {filteredKeys.length === 0 ? <p className="panel" role="status">{pageCopy.noMatches}</p> : <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={routeCopy.attributes}>
      <table>
        <caption className="visually-hidden">{routeCopy.attributes}</caption>
        <thead><tr><th scope="col">{admin.category}</th><th scope="col">{tr('More')}</th></tr></thead>
        <tbody>{pageKeys.map(category => <tr key={category}>
          <th scope="row">{categories[category].label[locale]}</th>
          <td><AdminRowActions label={tr('More actions')}>
            <AdminRowLink icon="edit" href={'/admin/attributes/' + encodeURIComponent(category)}
              label={tr('Edit') + ' ' + categories[category].label[locale]} text={tr('Edit')} />
            {(options[category] ?? []).length > 0 && <AdminConfirmAction label={tr('Clear assignments')}
              title={tr('Clear category attributes?')}
              description={tr('Assignments cannot be cleared while products use these attributes.')}
              confirmLabel={tr('Clear assignments')} cancelLabel={tr('Cancel')} dir={locale === 'ar' ? 'rtl' : 'ltr'}
              onConfirm={() => clearCategoryAssignments(category)} />}
          </AdminRowActions></td>
        </tr>)}</tbody>
      </table>
    </div>}
    {filteredKeys.length > 0 && <Pagination page={assignmentPage} pageCount={pageCount} previous={pageCopy.previous}
      next={pageCopy.next} label={pageCopy.pages} onPageChange={setAssignmentPage} />}
    </div>
  }
  if (!entry || !product || !definition) return null
  const missingAttributes = definition.required.filter(code => !Object.hasOwn(product.attributes, code))
  const readiness = publicationReadiness(product as Product, options[product.category] ?? definition.optional, brands.map(brand => brand.slug), entry.verification ?? [])
  if (area === 'evidence') return <div className="stack admin-record-form">
    <p>{tr(admin.auditHint)} {tr('Evidence is private. An owner must approve the current SKU before it can be made available.')}</p>
    <Link href={'/admin/products/' + encodeURIComponent(product.slug)}>{tr('Open product editor')}</Link>
    {product.variants.length === 0 && <p className="panel">{tr('Add and save an inactive SKU before submitting evidence.')}</p>}
    {persisted?.product.variants.map(variant => {
      const record = entry.verification?.find(item => item.variantId === variant.id)
      return <VerificationEditor key={variant.id + (record?.reviewVersion ?? '')} variant={variant} record={record} role={role} reload={() => load(product.slug)} />
    })}
  </div>
  return <AdminFieldIssues.Provider value={fieldIssues}><form className="admin-editor admin-product-form admin-record-form stack" noValidate onSubmit={save} onChange={event => {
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
        extraAction={!persisted?.product.active && !product.demoFixture &&
          <Button type="submit" value="publish" loading={busy} disabled={pendingUploads > 0}>{tr('Publish product')}</Button>} />}
      {wellness(product) && <aside className="admin-note">
        <p>{tr(admin.auditHint)}</p>
        {entry.version > 0 && <Link href={'/admin/verification/' + encodeURIComponent(product.slug)}>{tr('Open SKU verification')}</Link>}
      </aside>}
      <section className="panel stack"><h2>{tr('Product readiness')}</h2>
        {persisted?.product.active && storefrontVisible
          ? <a href={pathFor(locale, '/products/' + encodeURIComponent(product.slug))}>{tr('View on storefront')}</a>
          : <p>{persisted?.product.active
            ? tr('Storefront listing is unavailable. Check the category, department, and SKU eligibility.')
            : tr('Drafts stay in the dashboard. Publish a ready product to show it in the store.')}</p>}
        <p role="status">{readiness.ready ? tr('Ready for commercial publication') : tr('Not ready for commercial publication')}</p>
        <ul>{readiness.checks.map(check => <li key={check.key}>{check.ready ? '✓' : '•'} {tr(check.key)}</li>)}</ul>
        {readiness.categoryProblems.length > 0 && <p className="admin-note">{tr('Category rules need attention')}: {readiness.categoryProblems.join(', ')}</p>}
        {!product.variants.some(item => item.active) && <p className="admin-note">{tr('Publication requires at least one eligible active variant.')}</p>}
        {missingAttributes.length > 0 && <p className="admin-note">{tr('Required attributes missing')} · {missingAttributes.map(code => attributes[code].label[locale]).join('، ')}</p>}
        <p>{tr('Set each SKU, pack, price and stock directly below. Health & Wellness variants still require owner approval.')}</p>
      </section>
      <fieldset className="stack"><legend>{tr('Product identity')}</legend>
        <div className="controls admin-product-identity-grid">
          <AdminField label={admin.slug} fieldPath="product.slug" required><input dir="ltr" value={product.slug} readOnly={entry.version !== 0} onChange={event => update({ slug: event.target.value })} /></AdminField>
          <AdminField label={admin.category} fieldPath="product.category" required><select value={product.category} onChange={event => {
            const category = event.target.value
            const next = categories[category]
            const allowed = new Set([...next.required, ...(options[category] ?? next.optional)])
            update({ category, type: Object.keys(next.types)[0], attributes: Object.fromEntries(
              Object.entries(product.attributes).filter(([key]) => allowed.has(key)),
            ) })
          }}>
            {Object.entries(categories).map(([code, category]) => <option key={code} value={code}>{category.label[locale]}</option>)}
          </select></AdminField>
          <AdminField label={admin.type} fieldPath="product.type" required><select value={product.type} onChange={event => update({ type: event.target.value })}>
            {Object.entries(definition.types).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
          </select></AdminField>
          <AdminField label={admin.form} fieldPath="product.form"><select value={product.form ?? ''} onChange={event => update({ form: (event.target.value || undefined) as Product['form'] })}>
            <option value="">{admin.choose}</option>
            {Object.entries(productForms).map(([code, label]) => <option key={code} value={code}>{label[locale]}</option>)}
          </select></AdminField>
          <AdminField label={admin.brand} fieldPath="product.brand"><select value={product.brand ?? ''} disabled={Boolean(product.demoFixture)}
            onChange={event => update({ brand: event.target.value || undefined })}>
            <option value="">{admin.none}</option>
            {product.brand && !brands.some(brand => brand.slug === product.brand) &&
              <option value={product.brand} disabled>{product.brand}</option>}
            {brands.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name[locale]}</option>)}
          </select></AdminField>
          <NumberField fieldPath="product.sortOrder" label={admin.order} value={product.sortOrder} onChange={sortOrder => update({ sortOrder: sortOrder ?? 0 })} />
          <AdminField label={admin.country} fieldPath="product.country"><input value={product.country ?? ''} onChange={event => update({ country: event.target.value || undefined })} /></AdminField>
        </div>
      </fieldset>
      <fieldset className="stack"><legend>{tr('Bilingual product content')}</legend>
        {localizedFields.map(field => <Bilingual key={field} fieldPath={`product.${field}`} label={admin[field]} value={product[field]} long={field !== 'title' && field !== 'subtitle' && field !== 'badge'}
          onChange={value => update({ [field]: value })} />)}
        {product.category === 'body-moisturizers' && (['texture', 'skinFeel', 'intendedUse'] as const).map(field =>
          <Bilingual key={field} fieldPath={`product.${field}`} label={admin[field]} value={product[field]} onChange={value => update({ [field]: value })} />)}
      </fieldset>
        <fieldset className="controls"><legend>{admin.attributes}</legend>
          {[...definition.required, ...(options[product.category] ?? definition.optional)].map(code =>
            <AttributeInput key={code} fieldPath={`product.attributes.${code}`} code={code} value={product.attributes[code]} required={definition.required.includes(code)} change={value => {
              const attributes = { ...product.attributes }
              if (value === undefined) delete attributes[code]
              else attributes[code] = value
              update({ attributes })
            }} />)}
        </fieldset>
        <fieldset className="row"><legend>{admin.goals}</legend>
          {Object.entries(goals).map(([code, label]) => <label className="inline" key={code}>
            <input type="checkbox" checked={product.goals.includes(code)} onChange={event => update({
              goals: event.target.checked ? [...product.goals, code] : product.goals.filter(goal => goal !== code),
            })} />{label[locale]}
          </label>)}
        </fieldset>
        <fieldset className="row"><legend>{tr('Visibility and merchandising')}</legend>
          {(['featured', 'imported', 'vegan', ...(persisted?.product.active || product.demoFixture ? ['active'] as const : [])] as const).map(field => <label className="inline" key={field}>
            <input type="checkbox" checked={Boolean(product[field])} disabled={field === 'active' && !product.active && !readiness.ready} onChange={event => update({ [field]: event.target.checked })} />
            {admin[field === 'active' ? 'published' : field]}
          </label>)}
        </fieldset>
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
              field?.focus()
              field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}>{translateAdminPath(locale, issue.path)}</Button>: {tr(issue.message)}
          </li>)}</ul>
        </section>}
        {product.variants.map((variant, variantIndex) => <div id={variant.id} className="admin-variant" key={variant.id}><VariantEditor fieldPrefix={`product.variants.${variantIndex}`} variant={variant} product={product} canUpload={role === 'owner'}
          mediaBusy={busy} onUploadChange={trackUpload}
          change={patch => update(current => ({ variants: current.variants.map(item => item.id === variant.id ? { ...item, ...patch } : item) }))}
          reviewBlocked={busy || pendingUploads > 0 || dirty || !persisted?.product.variants.some(item => item.id === variant.id)}
          reviewVitaminC={role === 'owner' && !product.demoFixture ? approved => { void reviewVitaminC(variant.id, approved) } : undefined}
          remove={pendingUploads > 0 || persisted?.product.variants.some(item => item.id === variant.id) ? undefined : () =>
            update({ variants: product.variants.filter(item => item.id !== variant.id) })} /></div>)}
      <div className="admin-save">
        <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : undefined}>{notice || (dirty ? tr('Unsaved changes') : '')}</p>
        <div className="row">
          <IconAction icon="add" label={admin.addVariant} text={admin.addVariant} tooltip={false}
            onClick={() => update({ variants: [...product.variants, draftVariant()] })} />
          {!heading && <Button type="submit" loading={busy} disabled={pendingUploads > 0}>{busy ? tr('Saving…') : admin.save}</Button>}
          {!heading && !persisted?.product.active && !product.demoFixture &&
            <Button type="submit" value="publish" loading={busy} disabled={pendingUploads > 0}>{tr('Publish product')}</Button>}
        </div>
      </div>
    </form></AdminFieldIssues.Provider>
}
