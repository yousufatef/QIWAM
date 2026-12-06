'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { launchAssortment, plannedVariants } from '@/config/assortment'
import type { AdminArea } from '@/config/admin-areas'
import { AdminRecords } from './records'
import { IconAction } from '@/components/store/icons'
import { attributes, categories, flavorLabels, goals, productForms } from '@/config/catalog'
import { wellness } from '@/lib/catalog/rules'
import { sourcingStatus } from '@/lib/catalog/sourcing'
import type { Copy, PlannedVariant, Product, Role, TaxonomyRecord, Variant, Verification } from '@/lib/catalog/types'
import { AttributeInput, Bilingual, emptyCopy, FactsEditor, ImagesEditor, NumberField } from './fields'
import { admin, evidenceLabels, request } from './shared'
import { AdminRequestError, clearFieldIssuesForPath, fieldPathMatchesIssue, type FieldIssue } from './validation'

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

function draftVariant(plan?: PlannedVariant): EditVariant {
  const data = plan?.sourcing?.data
  return { id: crypto.randomUUID(), sku: data?.sku ?? '', pack: { amount: data?.packAmount, unit: data?.packUnit },
    price: data?.price, stock: data?.stock, flavor: plan?.flavor, launchSlot: plan?.key, images: [], sortOrder: 0, active: false }
}

function missingVariantFields(variant: EditVariant) {
  return [
    !variant.sku.trim() && admin.sku,
    (!(variant.pack.amount && variant.pack.amount > 0) || !variant.pack.unit) && 'exact pack amount and unit',
    variant.price === undefined && admin.price,
    variant.stock === undefined && 'confirmed stock',
  ].filter(Boolean)
}

function planLabel(plan: PlannedVariant, index: number) {
  return [`Option ${index + 1}`, plan.flavor && flavorLabels[plan.flavor]?.en, plan.packTarget].filter(Boolean).join(' · ')
}

function draft(template?: (typeof launchAssortment)[number]): Entry {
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
  const [selected, setSelected] = useState(values)
  if (role !== 'owner' || !categories[category].optional.length) return null
  async function save() {
    try {
      await request('/categories/' + category + '/attributes', 'PUT', { optionalAttributes: selected })
      notify(admin.saved)
    } catch (error) { notify(error instanceof Error ? error.message : admin.failed) }
  }
  return <fieldset className="row"><legend>{categories[category].label.en}</legend>
    {categories[category].optional.map(code => <label className="inline" key={code}>
      <input type="checkbox" checked={selected.includes(code)} onChange={event =>
        setSelected(event.target.checked ? [...selected, code] : selected.filter(value => value !== code))} />{attributes[code].label.en}
    </label>)}
    <button type="button" className="secondary" onClick={save}>{admin.apply}</button>
  </fieldset>
}

function BrandForm({ initial, onSaved }: { initial?: Brand; onSaved: (brand: Brand) => void }) {
  const [brand, setBrand] = useState<Brand>(initial ?? { slug: '', name: emptyCopy })
  const [notice, setNotice] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try {
      await request('/brands', 'PUT', brand)
      onSaved(brand)
      setNotice(admin.saved)
    } catch (error) { setNotice(error instanceof Error ? error.message : admin.failed) }
  }
  return <form className="panel stack" onSubmit={save}>
    <label>Brand slug<input readOnly={Boolean(initial)} value={brand.slug} onChange={event => setBrand({ ...brand, slug: event.target.value })} required /></label>
    <Bilingual label={admin.brandName} value={brand.name} onChange={name => setBrand({ ...brand, name })} />
    <IconAction icon={initial ? 'edit' : 'add'} label={admin.addBrand} text={admin.addBrand} tooltip={false} variant="primary" type="submit" />
    <p role="status">{notice}</p>
  </form>
}

function Brands({ initial }: { initial: Brand[] }) {
  const [brands, setBrands] = useState(initial)
  const [selected, setSelected] = useState('')
  const brand = brands.find(item => item.slug === selected)
  return <div className="stack">
    <label>Choose a brand to edit<select value={selected} onChange={event => setSelected(event.target.value)}>
      <option value="">Create a new brand</option>
      {brands.map(item => <option key={item.slug} value={item.slug}>{item.name.en}</option>)}
    </select></label>
    <BrandForm key={selected} initial={brand} onSaved={saved => {
      setBrands(list => [...list.filter(item => item.slug !== saved.slug), saved])
    }} />
  </div>
}

function VerificationEditor({ variant, record, role, reload }: { variant: Variant; record?: Review; role: Role; reload: () => Promise<void> }) {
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
    } catch (error) { setMessage(error instanceof Error ? error.message : admin.failed) }
  }
  async function review(outcome: 'approved' | 'rejected') {
    if (!record) return
    try {
      await request(endpoint + '/review', 'POST', { outcome, fingerprint: record.fingerprint, reviewVersion: record.reviewVersion })
      await reload()
      setMessage(admin.updatedEvidence)
    } catch (error) { setMessage(error instanceof Error ? error.message : admin.failed) }
  }
  if (record?.fixture) return <section className="panel stack">
    <h3>{admin.verification} · {variant.sku}</h3>
    <p>Development-only regulatory fixture. No commercial or regulatory approval was granted.</p>
    <p>{record.classification} · {record.current ? 'Current for demo only' : 'Inactive or stale fixture'}</p>
  </section>
  return <section className="panel stack">
    <h3>{admin.verification} · {variant.sku}</h3>
    <p>{record ? admin[record.status] : admin.draft}{record?.status === 'approved' && !record.current ? ' · ' + admin.stale : ''}</p>
    <form className="controls" onSubmit={submit}>
      {(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>).map(field => <label key={field}>{evidenceLabels[field]}
        <textarea value={evidence[field]} required={field !== 'extraEvidence'} onChange={event => setEvidence({ ...evidence, [field]: event.target.value })} />
      </label>)}
      <label>Evidence expiry date<input type="date" value={evidence.expiresOn} onChange={event => setEvidence({ ...evidence, expiresOn: event.target.value })} /></label>
      <button>{admin.evidence}</button>
    </form>
    {role === 'owner' && record && <>
      <dl>{(Object.keys(evidenceLabels) as Array<keyof typeof evidenceLabels>).map(field =>
        <div key={field}><dt>{evidenceLabels[field]}</dt><dd>{record[field]}</dd></div>)}</dl>
      <div className="row">
        <button type="button" onClick={() => review('approved')} disabled={record.current}>{admin.approve}</button>
        <button type="button" className="secondary" onClick={() => review('rejected')}>{admin.reject}</button>
      </div>
    </>}
    <p role="status">{message}</p>
  </section>
}

function VariantEditor({ variant, product, plans, change, remove, reviewVitaminC, reviewBlocked, fieldPrefix }: {
  variant: EditVariant; product: EditProduct; plans: PlannedVariant[]; change: (value: EditVariant) => void; remove?: () => void;
  reviewVitaminC?: (approved: boolean) => void; reviewBlocked: boolean; fieldPrefix: string;
}) {
  const patch = (state: Partial<EditVariant>) => change({ ...variant, ...state })
  const missing = missingVariantFields(variant)
  const taken = new Set(product.variants.filter(item => item.id !== variant.id).map(item => item.launchSlot))
  const vitaminSource = variant.vitaminCSource ?? { form: emptyCopy, concentration: 0, stabilityReference: '', claimsReference: '' }
  return <fieldset className="stack"><legend>{admin.variant} {variant.sku}</legend>
    {missing.length > 0 && <p className="admin-note">Missing information · {missing.join(', ')}</p>}
    <div className="controls">
      {plans.length > 0 && <label>Approved option<select value={variant.launchSlot ?? ''} onChange={event => patch({ launchSlot: event.target.value || undefined })}>
        <option value="">No linked option</option>
        {plans.map((plan, index) => <option key={plan.key} value={plan.key}
          disabled={taken.has(plan.key) || (!!plan.flavor && plan.flavor !== variant.flavor)}>{planLabel(plan, index)}</option>)}
      </select></label>}
      <label>{admin.sku}<input data-field-path={`${fieldPrefix}.sku`} value={variant.sku} onChange={event => patch({ sku: event.target.value })} /></label>
      <NumberField fieldPath={`${fieldPrefix}.pack.amount`} label={admin.pack} value={variant.pack.amount} step="any" onChange={amount => patch({ pack: { ...variant.pack, amount } })} />
      <label>{admin.unit}<select data-field-path={`${fieldPrefix}.pack.unit`} value={variant.pack.unit ?? ''} onChange={event => patch({ pack: { ...variant.pack, unit: (event.target.value || undefined) as EditVariant['pack']['unit'] } })}>
        <option value="">{admin.choose}</option>
        {['g', 'kg', 'mL', 'L', 'count'].map(unit => <option key={unit}>{unit}</option>)}
      </select></label>
      <NumberField fieldPath={`${fieldPrefix}.packCount`} label={admin.packCount} value={variant.packCount} onChange={packCount => patch({ packCount })} />
      {categories[product.category].flavor && <label>{admin.flavor}<select value={variant.flavor ?? ''} onChange={event => patch({ flavor: event.target.value || undefined })}>
        <option value="">{admin.choose}</option>
        {Object.entries(flavorLabels).map(([code, label]) => <option key={code} value={code}>{label.en}</option>)}
      </select></label>}
      <NumberField fieldPath={`${fieldPrefix}.price`} label={admin.price} value={variant.price} onChange={price => patch({ price })} />
      <NumberField fieldPath={`${fieldPrefix}.compareAt`} label={admin.compareAt} value={variant.compareAt} onChange={compareAt => patch({ compareAt })} />
      <NumberField fieldPath={`${fieldPrefix}.stock`} label={admin.stock} value={variant.stock ?? undefined} onChange={stock => patch({ stock })} />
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
      <Bilingual fieldPath={`${fieldPrefix}.vitaminCSource.form`} label={admin.form} value={vitaminSource.form} onChange={form => patch({ vitaminCSource: { ...vitaminSource, form } })} />
      <NumberField fieldPath={`${fieldPrefix}.vitaminCSource.concentration`} label={admin.concentration} value={vitaminSource.concentration} step="any" onChange={concentration => patch({ vitaminCSource: { ...vitaminSource, concentration: concentration ?? 0 } })} />
      <label>{admin.stability}<input data-field-path={`${fieldPrefix}.vitaminCSource.stabilityReference`} value={vitaminSource.stabilityReference} onChange={event => patch({ vitaminCSource: { ...vitaminSource, stabilityReference: event.target.value } })} /></label>
      <label>{admin.claims}<input data-field-path={`${fieldPrefix}.vitaminCSource.claimsReference`} value={vitaminSource.claimsReference} onChange={event => patch({ vitaminCSource: { ...vitaminSource, claimsReference: event.target.value } })} /></label>
      <p className="admin-note">{product.demoFixture ? 'Development example. Public Vitamin C claims are withheld.' :
        reviewBlocked ? 'Save SKU changes before reviewing this evidence.' :
          variant.vitaminCReview ? 'Approved for public display for this SKU.' : 'Awaiting owner review. Check the exact SKU label and both supporting references before approving.'}</p>
      {reviewVitaminC && <button type="button" className="secondary" disabled={reviewBlocked} onClick={() => reviewVitaminC(!variant.vitaminCReview)}>
        {variant.vitaminCReview ? 'Withdraw Vitamin C approval' : 'Approve Vitamin C for this SKU'}
      </button>}
    </fieldset>}
    <ImagesEditor fieldPrefix={`${fieldPrefix}.images`} value={variant.images} change={images => patch({ images })} />
    {remove && <IconAction icon="remove" label={`${admin.remove} ${admin.variant} ${variant.sku}`.trim()}
      text={admin.remove} tooltip={false} variant="destructive" onClick={remove} />}
  </fieldset>
}

function TaxonomyEditor({ initial }: { initial: TaxonomyRecord }) {
  const [item, setItem] = useState(initial)
  const [message, setMessage] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    try { await request('/taxonomy', 'PUT', item); setMessage(admin.saved) }
    catch (error) { setMessage(error instanceof Error ? error.message : admin.failed) }
  }
  return <details className="panel">
    <summary>{item.label.en}</summary>
    <form className="stack" onSubmit={save}>
      <Bilingual label={admin.title} value={item.label} onChange={label => setItem({ ...item, label })} />
      <Bilingual label={admin.description} value={item.intro} long onChange={intro => setItem({ ...item, intro })} />
      <ImagesEditor fieldPrefix="image" single value={item.image ? [item.image] : []} change={images => setItem({ ...item, image: images.at(-1) })} />
      <NumberField label={admin.order} value={item.sortOrder} onChange={sortOrder => setItem({ ...item, sortOrder: sortOrder ?? 0 })} />
      <label className="inline"><input type="checkbox" checked={item.active} onChange={event => setItem({ ...item, active: event.target.checked })} />{admin.active}</label>
      <button>{admin.saveTaxonomy}</button><p role="status">{message}</p>
    </form>
  </details>
}

export function AdminCatalog({ initial, assignments, brands, tree, role, area, initialEntry, isNew, template }: {
  initial: Saved[]; assignments: Record<string, string[]>; brands: Brand[]; tree: TaxonomyRecord[]; role: Role;
  area: AdminArea | 'editor' | 'evidence'; initialEntry?: Entry; isNew: boolean; template?: string;
}) {
  const router = useRouter()
  const [options, setOptions] = useState(assignments)
  const [entry, setEntry] = useState<EditEntry | undefined>(() => initialEntry ?? (isNew ? draft(launchAssortment.find(item => item.type === template)) : undefined))
  const [persisted, setPersisted] = useState(initialEntry)
  const [notice, setNotice] = useState('')
  const [failed, setFailed] = useState(false)
  const [fieldIssues, setFieldIssues] = useState<FieldIssue[]>([])
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)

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
      if (!window.confirm('You have unsaved catalog changes. Leave this page and discard them?')) {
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
  }, [dirty])

  async function load(slug: string) {
    const saved = await request<Entry>('/products/' + encodeURIComponent(slug))
    setPersisted(saved)
    setEntry(saved)
  }
  function update(patch: Partial<EditProduct>) {
    setDirty(true)
    setEntry(current => current && { ...current, product: { ...current.product, ...patch } })
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!entry || busy) return
    if (entry.product.variants.some(variant => missingVariantFields(variant).length)) {
      setFailed(true)
      setFieldIssues([])
      setNotice('Complete the missing SKU, pack, price and stock fields, or remove the unfinished editor row before saving.')
      return
    }
    setBusy(true)
    setFailed(false)
    setFieldIssues([])
    setNotice('')
    try {
      const saved = await request<Saved>('/products', 'PUT', { product: entry.product, version: entry.version })
      setEntry(saved)
      setPersisted(saved)
      setDirty(false)
      setNotice(admin.saved)
      if (isNew) router.replace('/admin/products/' + encodeURIComponent(saved.product.slug))
    } catch (error) {
      setFailed(true)
      setFieldIssues(error instanceof AdminRequestError ? error.fieldIssues : [])
      setNotice(error instanceof Error ? error.message : admin.failed)
    } finally { setBusy(false) }
  }
  async function reviewVitaminC(variantId: string, approved: boolean) {
    if (!entry || !entry.version || busy || dirty || role !== 'owner') return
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
      setNotice(approved ? 'Vitamin C evidence approved.' : 'Vitamin C approval withdrawn.')
    } catch (error) {
      setFailed(true)
      setNotice(error instanceof Error ? error.message : admin.failed)
    } finally { setBusy(false) }
  }
  const product = entry?.product
  const definition = product && categories[product.category]
  const localizedFields = ['title', 'description', 'subtitle', 'badge', 'ingredients', 'directions', 'warnings'] as const

  if (area === 'products' || area === 'inventory' || area === 'verification') {
    return <AdminRecords area={area} items={initial} tree={tree} />
  }
  if (area === 'brands') return <Brands initial={brands} />
  if (area === 'departments' || area === 'categories') return <div className="stack">{tree
    .filter(item => item.kind === (area === 'departments' ? 'department' : 'category'))
    .map(item => <TaxonomyEditor initial={item} key={item.code} />)}</div>
  if (area === 'attributes') return <div className="stack">
    <p role="status">{notice}</p>
    {Object.keys(categories).map(category => <Checklist key={category} category={category} values={options[category] ?? []} role={role} notify={async message => {
      setNotice(message)
      if (message === admin.saved) {
        try {
          const config = await request<{ assignments: Record<string, string[]> }>('/catalog')
          setOptions(config.assignments)
        } catch { setNotice('Assignments were saved. Refresh this page to load the latest settings.') }
      }
    }} />)}
  </div>
  if (!entry || !product || !definition) return null
  const plans = (plannedVariants(product) ?? []).map(plan => ({
    ...plan, sourcing: product.plannedVariants?.find(item => item.key === plan.key)?.sourcing,
  }))
  const missingAttributes = definition.required.filter(code => !Object.hasOwn(product.attributes, code))
  if (area === 'evidence') return <div className="stack">
    <p>{admin.auditHint} Evidence is private. An owner must approve the current SKU before it can be made available.</p>
    <Link href={'/admin/products/' + encodeURIComponent(product.slug)}>Open product editor</Link>
    {product.variants.length === 0 && <p className="panel">Add and save an inactive SKU before submitting evidence.</p>}
    {persisted?.product.variants.map(variant => {
      const record = entry.verification?.find(item => item.variantId === variant.id)
      return <VerificationEditor key={variant.id + (record?.reviewVersion ?? '')} variant={variant} record={record} role={role} reload={() => load(product.slug)} />
    })}
  </div>
  return <div className="stack">
    {wellness(product) && <aside className="admin-note">
      <p>{admin.auditHint}</p>
      {entry.version > 0 && <Link href={'/admin/verification/' + encodeURIComponent(product.slug)}>Open SKU verification</Link>}
    </aside>}
    <form className="admin-product-form stack" onSubmit={save} onChange={event => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      const path = target.dataset.fieldPath
      if (!path) return
      const remaining = clearFieldIssuesForPath(fieldIssues, path)
      if (remaining.length !== fieldIssues.length) {
        setFieldIssues(remaining)
        setNotice('Field updated. Save again to check the remaining values.')
      }
    }} aria-busy={busy}>
      {plans.length > 0 && <fieldset className="stack"><legend>Approved variant options</legend>
        <p>Verify sourcing before preparing an inactive commercial variant.</p>
        <Link href={'/admin/variant-plans?product=' + encodeURIComponent(product.slug)}>Manage sourcing for this product</Link>
        {!product.variants.some(item => item.active) && <p className="admin-note">Publication requires at least one eligible active variant.</p>}
        {missingAttributes.length > 0 && <p className="admin-note">Required attributes missing · {missingAttributes.map(code => attributes[code].label.en).join(', ')}</p>}
        <ul>{plans.map((plan, index) => {
          const option = product.variants.find(item => item.launchSlot === plan.key)
          const saved = persisted?.product.variants.some(item => item.id === option?.id)
          const status = sourcingStatus(product, plan)
          return <li key={plan.key}>
            <div className="row"><strong>{planLabel(plan, index)}</strong>
              {option ? <small>{saved ? option.sku || 'SKU required' : 'Unsaved details'}</small> :
                status === 'Verified' ? <IconAction icon="add" label="Prepare inactive SKU" text="Prepare inactive SKU" tooltip={false}
                  onClick={() => update({ variants: [...product.variants, draftVariant(plan)] })} /> : <small>{status}</small>}
              {option && <IconAction icon="edit" href={'#' + option.id} label={'Edit option ' + (option.sku || planLabel(plan, index))}
                text="Edit option" tooltip={false} variant="quiet" />}
            </div>
          </li>
        })}</ul>
      </fieldset>}
      <fieldset className="stack"><legend>Product identity</legend>
        <div className="controls">
          <label>{admin.slug}<input data-field-path="product.slug" value={product.slug} readOnly={entry.version !== 0} onChange={event => update({ slug: event.target.value })} required /></label>
          <label>{admin.category}<select data-field-path="product.category" value={product.category} onChange={event => {
            const category = event.target.value
            const next = categories[category]
            const allowed = new Set([...next.required, ...(options[category] ?? next.optional)])
            update({ category, type: Object.keys(next.types)[0], attributes: Object.fromEntries(
              Object.entries(product.attributes).filter(([key]) => allowed.has(key)),
            ) })
          }}>
            {Object.entries(categories).map(([code, category]) => <option key={code} value={code}>{category.label.en}</option>)}
          </select></label>
          <label>{admin.type}<select data-field-path="product.type" value={product.type} onChange={event => update({ type: event.target.value })}>
            {Object.entries(definition.types).map(([code, label]) => <option key={code} value={code}>{label.en}</option>)}
          </select></label>
          <label>{admin.form}<select data-field-path="product.form" value={product.form ?? ''} onChange={event => update({ form: (event.target.value || undefined) as Product['form'] })}>
            <option value="">{admin.choose}</option>
            {Object.entries(productForms).map(([code, label]) => <option key={code} value={code}>{label.en}</option>)}
          </select></label>
          <label>{admin.brand}<select data-field-path="product.brand" value={product.brand ?? ''} onChange={event => update({ brand: event.target.value || undefined })}>
            <option value="">{admin.none}</option>{brands.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name.en}</option>)}
          </select></label>
          <NumberField fieldPath="product.sortOrder" label={admin.order} value={product.sortOrder} onChange={sortOrder => update({ sortOrder: sortOrder ?? 0 })} />
          <label>{admin.country}<input data-field-path="product.country" value={product.country ?? ''} onChange={event => update({ country: event.target.value || undefined })} /></label>
        </div>
      </fieldset>
      <fieldset className="stack"><legend>Bilingual product content</legend>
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
            })} />{label.en}
          </label>)}
        </fieldset>
        <fieldset className="row"><legend>Visibility and merchandising</legend>
          {(['featured', 'imported', 'vegan', 'active'] as const).map(field => <label className="inline" key={field}>
            <input type="checkbox" checked={Boolean(product[field])} onChange={event => update({ [field]: event.target.checked })} />
            {admin[field === 'active' ? 'published' : field]}
          </label>)}
        </fieldset>
        {definition.serving && <fieldset className="stack"><legend>Shared label information</legend>
          <Bilingual fieldPath="product.servingSize" label={admin.servingSize} value={product.servingSize} onChange={servingSize => update({ servingSize: servingSize.en || servingSize.ar ? servingSize : undefined })} />
          <NumberField fieldPath="product.servings" label={admin.servings} value={product.servings} onChange={servings => update({ servings })} />
          <FactsEditor fieldPrefix="product.facts" value={product.facts} change={facts => update({ facts })} />
        </fieldset>}
        <fieldset className="stack"><legend>Product media</legend><ImagesEditor fieldPrefix="product.images" value={product.images} change={images => update({ images })} /></fieldset>
        {fieldIssues.length > 0 && <section className="admin-note" aria-label="Fields needing attention">
          <h2>Check these fields</h2>
          <ul>{fieldIssues.map((issue, index) => <li key={`${issue.path}-${index}`}>
            <button type="button" className="secondary" onClick={() => {
              const controls = Array.from(document.querySelectorAll<HTMLElement>('[data-field-path]'))
              const field = controls.find(control => fieldPathMatchesIssue(issue.path, control.dataset.fieldPath ?? ''))
              field?.focus()
              field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
            }}>{issue.path}</button>: {issue.message}
          </li>)}</ul>
        </section>}
        {product.variants.map((variant, variantIndex) => <div id={variant.id} className="admin-variant" key={variant.id}><VariantEditor fieldPrefix={`product.variants.${variantIndex}`} variant={variant} product={product} plans={plans}
          change={value => update({ variants: product.variants.map(item => item.id === variant.id ? value : item) })}
          reviewBlocked={busy || dirty || !persisted?.product.variants.some(item => item.id === variant.id)}
          reviewVitaminC={role === 'owner' && !product.demoFixture ? approved => { void reviewVitaminC(variant.id, approved) } : undefined}
          remove={persisted?.product.variants.some(item => item.id === variant.id) ? undefined : () => {
            if (window.confirm('Remove this unsaved variant from the product?')) update({ variants: product.variants.filter(item => item.id !== variant.id) })
          }} /></div>)}
      <div className="admin-save">
        <p role={failed ? 'alert' : 'status'} className={failed ? 'error' : undefined}>{notice || (dirty ? 'Unsaved changes' : '')}</p>
        <div className="row">
          {plans.length === 0 && <IconAction icon="add" label={admin.addVariant} text={admin.addVariant} tooltip={false}
            onClick={() => update({ variants: [...product.variants, draftVariant()] })} />}
          <button disabled={busy}>{busy ? 'Saving…' : admin.save}</button>
        </div>
      </div>
    </form>
  </div>
}
