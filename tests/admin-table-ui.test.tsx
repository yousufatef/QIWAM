import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { AdminConfirmAction, AdminRowActions, AdminRowLink, AdminTableFilter, AdminTableSearch } from '../components/admin/table-ui'

vi.mock('@/components/store/icons', () => import('../components/store/icons'))
vi.mock('../components/admin/navigation', () => ({ useAdminLocale: () => 'en' }))

describe('shared Admin table UI', () => {
  it('renders a localized search control with a programmatic label and RTL support', () => {
    const html = renderToStaticMarkup(
      <AdminTableSearch label="ابحث في السجلات" placeholder="ابحث في السجلات" value="" onChange={() => undefined} dir="rtl" />,
    )
    expect(html).toContain('class="admin-table-search" dir="rtl"')
    expect(html).toContain('class="visually-hidden">ابحث في السجلات</span>')
    expect(html).toContain('type="search" dir="rtl"')
    expect(html).toContain('placeholder="ابحث في السجلات"')
  })

  it('keeps the icon in the RTL layout and lets the query determine input direction', () => {
    const html = renderToStaticMarkup(
      <AdminTableSearch label="ابحث في السجلات" placeholder="ابحث في السجلات" value="SKU-123" onChange={() => undefined} dir="rtl" />,
    )
    expect(html).toContain('class="admin-table-search" dir="rtl"><svg')
    expect(html).toContain('type="search" dir="auto"')
  })

  it('renders a collapsed, localized filter trigger with applied state', () => {
    const html = renderToStaticMarkup(
      <AdminTableFilter label="Filter" applyLabel="Apply" values={{ status: ['draft'] }}
        groups={[{ key: 'status', label: 'Publication status', options: [{ value: 'draft', label: 'Draft' }] }]}
        onChange={() => undefined} dir="rtl" />,
    )
    expect(html).toContain('class="admin-table-filter-trigger"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('data-active="true"')
    expect(html).toContain('dir="rtl"')
  })

  it('renders a named row menu trigger without displaying the actions on initial render', () => {
    const html = renderToStaticMarkup(
      <AdminRowActions label="More actions">
        <AdminRowLink icon="edit" href="/admin/products/item" label="Edit item" text="Edit" />
      </AdminRowActions>,
    )
    expect(html).toContain('class="admin-row-actions-trigger"')
    expect(html).toContain('aria-label="More actions"')
    expect(html).toContain('aria-haspopup="menu"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('/admin/products/item')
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
