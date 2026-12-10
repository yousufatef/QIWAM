import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AdminConfirmAction, AdminRowActions, AdminTableFilter, AdminTableSearch } from '../components/admin/table-ui'
import { IconAction } from '../components/store/icons'

vi.mock('@/components/store/icons', () => import('../components/store/icons'))

describe('shared Admin table UI', () => {
  it('renders a localized search control with a programmatic label and RTL support', () => {
    const html = renderToStaticMarkup(
      <AdminTableSearch label="Search records" placeholder="Find a record" value="" onChange={() => undefined} dir="rtl" />,
    )
    expect(html).toContain('class="admin-table-search" dir="rtl"')
    expect(html).toContain('class="visually-hidden">Search records</span>')
    expect(html).toContain('type="search" dir="auto"')
    expect(html).toContain('placeholder="Find a record"')
  })

  it('renders the compact filter disclosure with an accessible labelled select', () => {
    const html = renderToStaticMarkup(
      <AdminTableFilter label="Filter" fieldLabel="Publication status" value="draft"
        options={[{ value: '', label: 'All statuses' }, { value: 'draft', label: 'Draft' }]}
        onChange={() => undefined} dir="rtl" />,
    )
    expect(html).toContain('class="admin-table-filter" dir="rtl"')
    expect(html).toContain('<summary class="admin-table-filter-trigger"')
    expect(html).toMatch(/aria-controls="[^"]+-panel"/)
    expect(html).toContain('Publication status')
    expect(html).toContain('<option value="draft" selected="">Draft</option>')
  })

  it('renders accessible row actions as a shared disclosure with action links', () => {
    const html = renderToStaticMarkup(
      <AdminRowActions label="More actions">
        <IconAction icon="edit" href="/admin/products/item" label="Edit item" text="Edit" tooltip={false} variant="quiet" />
      </AdminRowActions>,
    )
    expect(html).toContain('class="admin-row-actions"')
    expect(html).toContain('<summary class="admin-row-actions-trigger" aria-label="More actions"')
    expect(html).toContain('href="/admin/products/item"')
    expect(html).toContain('Edit</span>')
  })

  it('uses the shared confirmation dialog without creating a nested editor form', () => {
    const html = renderToStaticMarkup(
      <form>
        <AdminConfirmAction label="Delete" title="Delete product?" description="This cannot be undone."
          confirmLabel="Delete" cancelLabel="Cancel" dir="rtl" onConfirm={() => undefined} />
      </form>,
    )
    expect(html).toContain('aria-label="Delete"')
    expect(html).toContain('<dialog')
    expect(html).toContain('Delete product?')
    expect(html).toContain('This cannot be undone.')
    expect(html).toContain('dir="rtl"')
    expect(html.match(/<form\b/g)).toHaveLength(1)
  })
})
