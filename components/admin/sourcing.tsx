'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { sourcingLabels, sourcingStatuses, sourcingStatus, sourcingSummary, missingSourcing, needsRegulatoryEvidence } from '@/lib/catalog/sourcing'
import type { Copy, PlannedVariant, Product, Role, SourcingData } from '@/lib/catalog/types'
import { request } from './shared'

type Item = { product: Product; version: number }
type SaveResult = { plan: PlannedVariant; version: number }
type ImportResult = {
  preview: string; canApply: boolean; applied: boolean; changedProducts: number
  rows: Array<{ row: number; slug: string; key: string; title: Copy; errors: string[]; missing: string[]; changed: boolean; status?: typeof sourcingStatuses[number] }>
}
const fields = Object.keys(sourcingLabels) as Array<keyof SourcingData>
const numeric = new Set(['packAmount', 'price', 'stock'])
const long = new Set(['images', 'labelEvidence', 'regulatoryEvidence', 'notes'])
const units = ['g', 'kg', 'mL', 'L', 'count']
const errorMessage = (error: unknown) => {
  if (!(error instanceof Error)) return 'The request did not complete.'
  if (['SOURCING_VERSION_CONFLICT', 'SOURCING_PREVIEW_STALE'].includes(error.message)) {
    return 'The catalog changed while you were editing. Refresh your data, then try again.'
  }
  return error.message
}

function PlanForm({ product, plan, version, role, onSaved }: {
  product: Product; plan: PlannedVariant; version: number; role: Role; onSaved: (result: SaveResult) => void
}) {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [dirty, setDirty] = useState(false)
  const missing = missingSourcing(product, plan.sourcing?.data)
  const status = sourcingStatus(product, plan)
  const url = '/sourcing/' + encodeURIComponent(product.slug) + '/' + encodeURIComponent(plan.key)
  async function run(data?: Record<string, string | number>) {
    setBusy(true)
    setFailed(false)
    setMessage('')
    try {
      const next = data ? await request<SaveResult>(url, 'PUT', { data, version })
        : await request<SaveResult>(url + '/verify', 'POST', { version })
      onSaved(next)
      setDirty(false)
      setMessage(data ? 'Sourcing data saved.' : 'Sourcing verified.')
    } catch (error) { setFailed(true); setMessage(errorMessage(error)) }
    finally { setBusy(false) }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = new FormData(event.currentTarget)
    const data: Record<string, string | number> = {}
    for (const field of fields) {
      const value = String(input.get(field) ?? '').trim()
      if (value) data[field] = numeric.has(field) ? Number(value) : value
    }
    void run(data)
  }
  return <details className="panel sourcing-plan">
    <summary><strong>{product.title.en}</strong> <bdi>{plan.key}</bdi> <span className="admin-chip">{status}</span></summary>
    <div className="stack">
      <div className="row"><Link href={'/admin/products/' + encodeURIComponent(product.slug)}>Open product</Link>
        {[plan.flavor, plan.packTarget].filter(Boolean).length > 0 && <small>Sourcing target · {[plan.flavor, plan.packTarget].filter(Boolean).join(' · ')}</small>}</div>
      {missing.length > 0 && <p className="admin-note">Missing · {missing.map(key => sourcingLabels[key]).join(', ')}</p>}
      {needsRegulatoryEvidence(product) && <p>Sourcing verification records the submitted references. The exact Egyptian-market SKU still needs separate Health & Wellness approval before activation.</p>}
      <form className="stack" onSubmit={save} onChange={() => setDirty(true)}>
        <div className="sourcing-fields">{fields.map(field => {
          const value = plan.sourcing?.data[field]
          return <label key={field}>{sourcingLabels[field]}
            {field === 'packUnit' ? <select name={field} defaultValue={value ?? ''}>
              <option value="">Select a unit</option>{units.map(unit => <option key={unit}>{unit}</option>)}
            </select> : long.has(field) ? <textarea name={field} defaultValue={value ?? ''} rows={3}
              maxLength={field === 'notes' ? 4000 : 3000} placeholder={field === 'notes' ? undefined : 'One reference per line'} /> :
              <input name={field} type={numeric.has(field) ? 'number' : 'text'} defaultValue={value ?? ''}
                min={numeric.has(field) ? 0 : undefined} step={field === 'packAmount' ? 'any' : undefined}
                dir={field === 'sku' || field === 'barcode' ? 'ltr' : undefined} maxLength={100} />}
          </label>
        })}</div>
        <div className="row">
          <button disabled={busy || !dirty}>Save sourcing</button>
          {role === 'owner' && <button className="secondary" type="button" disabled={busy || dirty || status !== 'Ready for Review'}
            onClick={() => run()}>Verify sourcing</button>}
        </div>
        {dirty && <small>Save changes before verification.</small>}
        <p role={failed ? 'alert' : 'status'}>{message}</p>
      </form>
    </div>
  </details>
}

export function SourcingAdmin({ initial, role, productFilter }: { initial: Item[]; role: Role; productFilter?: string }) {
  const [items, setItems] = useState(initial)
  const [query, setQuery] = useState(productFilter ?? '')
  const [status, setStatus] = useState('')
  const [csv, setCsv] = useState('')
  const [preview, setPreview] = useState<ImportResult>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [sheetGeneration, setSheetGeneration] = useState(0)
  const summary = sourcingSummary(items.map(item => item.product))
  const term = query.trim().toLowerCase()
  const plans = items.flatMap(({ product, version }) => (product.plannedVariants ?? []).flatMap(plan => {
    if (status && sourcingStatus(product, plan) !== status) return []
    return !term || [product.slug, product.title.en, product.title.ar, plan.key, plan.sourcing?.data.sku, plan.sourcing?.data.supplier]
      .some(value => value?.toLowerCase().includes(term)) ? [{ product, version, plan }] : []
  }))
  async function inspect(apply = false) {
    if (!csv || busy) return
    setBusy(true)
    setFailed(false)
    setMessage('')
    try {
      const result = await request<ImportResult>('/sourcing/import', 'POST', { csv, preview: apply ? preview?.preview : undefined })
      if (result.applied) {
        setPreview(undefined)
        setCsv('')
        const current = await request<{ items: Item[] }>('/sourcing')
        setItems(current.items)
        setSheetGeneration(value => value + 1)
        setMessage('Sourcing data imported.')
      } else setPreview(result)
    } catch (error) {
      setPreview(undefined)
      setFailed(true)
      setMessage(errorMessage(error))
    } finally { setBusy(false) }
  }
  const metrics = [['Planned variants', summary.total], ...sourcingStatuses.map(label => [label, summary[label]]),
    ['Products with a verified option available for SKU creation', summary.eligibleProducts]] as const
  return <div className="stack">
    <div className="admin-page-heading"><div><h1>Variant Plans</h1><p>Record supplier data and review evidence for the approved assortment.</p></div>
      <Link className="button" href="/api/admin/sourcing/export" prefetch={false} download="qawam-sourcing.csv">Download CSV</Link></div>
    <dl className="admin-metrics">{metrics.map(([label, count]) => <div key={label} className="panel admin-metric"><dt>{label}</dt><dd>{count}</dd></div>)}</dl>
    <details className="panel">
      <summary>Import sourcing CSV</summary>
      <div className="stack">
        <p>Start with a fresh export. Blank sourcing cells clear the corresponding values. Changed data needs verification again.</p>
        <label>CSV file<input key={sheetGeneration} disabled={busy} type="file" accept=".csv,text/csv" onChange={async event => {
          const file = event.target.files?.[0]
          setCsv('')
          setPreview(undefined)
          setMessage('')
          setFailed(false)
          if (!file) return
          if (file.size > 200000) { setFailed(true); setMessage('Select a CSV under 200 KB.'); return }
          try { setCsv(await file.text()) } catch { setFailed(true); setMessage('The CSV could not be read.') }
        }} /></label>
        <div className="row">
          <button className="secondary" disabled={!csv || busy} onClick={() => inspect()}>Preview import</button>
          <button disabled={!preview?.canApply || !preview.changedProducts || busy} onClick={() => inspect(true)}>Apply reviewed import</button>
        </div>
        <p role={failed ? 'alert' : 'status'}>{message}</p>
        {preview && <div className="panel scroll admin-table" tabIndex={0} role="region" aria-label="Sourcing import preview">
          <table><caption>{preview.changedProducts} changed products</caption>
            <thead><tr><th scope="col">CSV row</th><th scope="col">Product</th><th scope="col">Plan</th><th scope="col">Result</th><th scope="col">Missing information or errors</th></tr></thead>
            <tbody>{preview.rows.map(row => <tr key={row.row}>
              <td>{row.row}</td><td><span lang="en">{row.title.en}</span><br /><bdi lang="ar" dir="rtl">{row.title.ar}</bdi></td>
              <th scope="row"><bdi>{row.key}</bdi></th>
              <td>{row.errors.length ? 'Invalid' : [row.changed ? 'Update' : 'No change', row.status].filter(Boolean).join(' · ')}</td>
              <td>{[...row.errors, ...row.missing].join(' · ') || 'None'}</td>
            </tr>)}</tbody>
          </table></div>}
      </div>
    </details>
    <div className="admin-list-controls">
      <label>Find a plan<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Product, plan, supplier or SKU" /></label>
      <label>Sourcing status<select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="">All statuses</option>{sourcingStatuses.map(value => <option key={value}>{value}</option>)}
      </select></label>
    </div>
    <p role="status">{plans.length} {plans.length === 1 ? 'plan' : 'plans'}</p>
    {plans.map(({ product, version, plan }) => <PlanForm key={sheetGeneration + ':' + product.slug + ':' + plan.key}
      product={product} plan={plan} version={version} role={role} onSaved={result => setItems(current => current.map(item =>
        item.product.id === product.id ? { version: result.version, product: { ...item.product,
          plannedVariants: item.product.plannedVariants?.map(option => option.key === result.plan.key ? result.plan : option) } } : item))} />)}
  </div>
}
