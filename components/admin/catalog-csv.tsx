'use client'

import { useState, type ChangeEvent } from 'react'
import { useRouter } from 'next/navigation'
import { request } from './shared'
import { translateAdminError } from './copy'
import { useAdminCopy, useAdminLocale, useAdminText } from './navigation'
import { Button } from '@/components/shared/button'
import { Spinner } from '@/components/shared/spinner'
import { Pagination } from './pagination'
import { useStoreActionToast } from '@/components/store/action-feedback'

type Result = { items: Array<{ slug: string; version: number }>; dryRun: boolean }

export function CatalogCsv() {
  const locale = useAdminLocale()
  const copy = useAdminCopy().records
  const tr = useAdminText()
  const router = useRouter()
  const notify = useStoreActionToast()
  const [csv, setCsv] = useState('')
  const [result, setResult] = useState<Result>()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [previewPage, setPreviewPage] = useState(1)
  const previewPageSize = 25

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
      setPreviewPage(1)
      if (dryRun) setMessage(`${tr('Preview valid for')} ${response.items.length} ${tr('products. Review before applying.')}`)
      else {
        notify(`${tr('CSV import complete')} ${response.items.length} ${tr('products.')}`)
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
      <Button type="button" disabled={!csv} loading={busy} onClick={() => { void run(true) }}>{busy ? tr('Checking…') : tr('Preview import')}</Button>
      {result?.dryRun && <Button type="button" loading={busy} onClick={() => { void run(false) }}>{tr('Apply import')}</Button>}
    </div>
    {result?.items.length ? <>
      <div className="panel scroll admin-table" role="region" tabIndex={0} aria-label={tr('Catalog CSV import and export')}>
        <table><caption className="visually-hidden">{tr('Catalog CSV import preview')}</caption><thead><tr><th scope="col">{copy.product}</th><th scope="col">{copy.version}</th></tr></thead>
          <tbody>{result.items.slice((previewPage - 1) * previewPageSize, previewPage * previewPageSize).map(item =>
            <tr key={item.slug}><th scope="row"><bdi>{item.slug}</bdi></th><td>{item.version}</td></tr>)}</tbody>
        </table>
      </div>
      <Pagination page={previewPage} pageCount={Math.ceil(result.items.length / previewPageSize)} previous={copy.previous}
        next={copy.next} label={copy.pages} onPageChange={setPreviewPage} />
    </> : null}
    {busy ? <Spinner label={tr('Checking…')} /> : <p role="status">{message}</p>}
  </details>
}
