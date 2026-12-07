'use client'

import { useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { request } from './shared'
import { translateAdminError } from './copy'
import { useAdminLocale, useAdminText } from './navigation'

type Result = { items: Array<{ slug: string; version: number }>; dryRun: boolean }

export function CatalogCsv() {
  const locale = useAdminLocale()
  const tr = useAdminText()
  const router = useRouter()
  const [csv, setCsv] = useState('')
  const [result, setResult] = useState<Result>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function read(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setResult(undefined)
    setMessage('')
    if (!file) { setCsv(''); return }
    if (file.size > 8_000_000) { setCsv(''); setMessage(tr('Catalog CSV must be under 8 MB.')); return }
    setCsv(await file.text())
  }

  async function run(dryRun: boolean) {
    if (!csv || busy) return
    setBusy(true)
    setMessage('')
    try {
      const response = await request<Result>('/catalog/import', 'POST', { csv, dryRun })
      setResult(response)
      if (dryRun) setMessage(`${tr('Preview valid for')} ${response.items.length} ${tr('products. Review before applying.')}`)
      else {
        setMessage(`${tr('CSV import complete')} ${response.items.length} ${tr('products.')}`)
        setCsv('')
        router.refresh()
      }
    } catch (error) { setMessage(error instanceof Error ? translateAdminError(locale, error.message) : tr('Catalog CSV import failed.')) }
    finally { setBusy(false) }
  }

  return <details className="panel stack">
    <summary>{tr('Catalog CSV import and export')}</summary>
    <p>{tr('Export the current catalog as one product row per SKU. Edit the product and variant JSON cells, keep the IDs and versions, then preview before applying. Health & Wellness approvals are managed separately and are never changed by CSV import.')}</p>
    <a className="button secondary" href="/api/admin/catalog/export" download="qawam-catalog.csv">{tr('Export catalog CSV')}</a>
    <label>{tr('Import catalog CSV')}<input type="file" accept=".csv,text/csv" onChange={event => { void read(event) }} /></label>
    <div className="row">
      <button type="button" disabled={!csv || busy} onClick={() => { void run(true) }}>{busy ? tr('Checking…') : tr('Preview import')}</button>
      {result?.dryRun && <button type="button" disabled={busy} onClick={() => { void run(false) }}>{tr('Apply import')}</button>}
    </div>
    {result?.items.length ? <ul>{result.items.map(item => <li key={item.slug}>{item.slug} · version {item.version}</li>)}</ul> : null}
    <p role="status">{message}</p>
  </details>
}
