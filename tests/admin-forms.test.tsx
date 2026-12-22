import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { governorates } from '../config/delivery'

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/delivery',
  useRouter: () => ({ replace: () => {}, refresh: () => {} }),
}))
vi.mock('@/config/site', () => import('../config/site'))
vi.mock('@/config/admin-areas', () => import('../config/admin-areas'))
vi.mock('@/components/shared/button', () => import('../components/shared/button'))
vi.mock('@/components/store/icons', () => import('../components/store/icons'))
vi.mock('../components/store/action-feedback', () => ({
  StoreActionFeedbackProvider: ({ children }: { children: ReactNode }) => children,
  useStoreActionToast: () => vi.fn(),
}))
vi.mock('../components/admin/table-ui', async importOriginal => {
  const table = await importOriginal<typeof import('../components/admin/table-ui')>()
  return {
    ...table,
    // Render the supplied actions so these server-rendered tests can inspect their destinations.
    AdminRowActions: ({ children }: { children: ReactNode }) => <div className="admin-row-actions">{children}</div>,
    AdminRowLink: ({ href, text }: { href: string; text: string }) => <a href={href}>{text}</a>,
    AdminRowCommand: ({ label }: { label: string }) => <button type="button">{label}</button>,
  }
})

import { DeliveryForm, DeliveryList, PromotionForm, PromotionList } from '../components/admin/commerce-settings'
import { AdminPreferencesProvider } from '../components/admin/navigation'
import { CatalogActions } from '../components/admin/catalog-actions'

describe('Admin commerce forms and navigation links', () => {
  it('keeps the product wizard required, gated, and explicit about an empty image list', () => {
    const source = readFileSync(join(process.cwd(), 'components/admin/catalog.tsx'), 'utf8')
    const fields = readFileSync(join(process.cwd(), 'components/admin/fields.tsx'), 'utf8')
    expect(source).toContain('value={product.category}')
    expect(source).toContain("tr('Select a category')")
    expect(source).toContain('value={product.title} required')
    expect(source).toContain('disabled={locked} onClick={continueCreation}')
    expect(source).toContain('if (blocking.length)')
    expect(source).toContain('!reachable')
    expect(source).not.toContain('admin-missing-fields')
    expect(source).toContain('disabled={saveDisabled}')
    expect(fields).toContain('No images yet. The first image is used as the main image.')
    expect(fields).toContain("createLabel={t('Upload image', 'رفع صورة')}")
    expect(fields).not.toContain('No matching records.')
  })

  it('places delivery edit links in the shared row action menu', () => {
    const html = renderToStaticMarkup(
      <AdminPreferencesProvider initialLocale="en">
        <DeliveryList
          zones={[{ code: 'cairo', active: true, fee: 65, daysMin: 2, daysMax: 4 }]}
          names={governorates}
        />
      </AdminPreferencesProvider>,
    )
    expect(html).toContain('href="/admin/delivery/cairo"')
    expect(html).toContain('class="admin-row-actions"')
    expect(html).toContain('role="switch"')
    expect(html).toContain('aria-checked="true"')
  })

  it('links promotions to dedicated edit pages and shows empty notice when none exist', () => {
    const emptyHtml = renderToStaticMarkup(
      <AdminPreferencesProvider initialLocale="en">
        <PromotionList promos={[]} />
      </AdminPreferencesProvider>,
    )
    expect(emptyHtml).toContain('No promotions yet. Use Create to add one.')

    const listHtml = renderToStaticMarkup(
      <AdminPreferencesProvider initialLocale="en">
        <PromotionList promos={[
          { code: 'SAVE10', kind: 'percent', value: 10, minSubtotal: 0, usageLimit: null, usedCount: 2, expiresAt: null, active: true },
          { code: 'UNUSED', kind: 'fixed', value: 25, minSubtotal: 0, usageLimit: null, usedCount: 0, expiresAt: null, active: false },
        ]} />
      </AdminPreferencesProvider>,
    )
    expect(listHtml).toContain('href="/admin/promos/SAVE10"')
    expect(listHtml).toContain('class="admin-row-actions"')
    expect(listHtml).toMatch(/<h2[^>]*>Delete Promotion<\/h2>/)
    expect(listHtml).toContain('Are you sure you want to delete promotion <strong><bdi>UNUSED</bdi></strong>?<br/>Promotions with uses or order history cannot be deleted.')
  })

  it('emphasizes the product name in the Arabic confirmation and isolates mixed-direction names', () => {
    const html = renderToStaticMarkup(
      <AdminPreferencesProvider initialLocale="ar">
        <CatalogActions kind="product" name="شامبو SKU-123" details={null} remove={() => undefined} />
      </AdminPreferencesProvider>,
    )
    expect(html).toContain('admin-confirm-dialog--delete')
    expect(html).toContain('dir="rtl"')
    expect(html).toMatch(/<h2[^>]*>حذف المنتج<\/h2>/)
    expect(html).toContain('هل أنت متأكد من حذف المنتج <strong><bdi>شامبو SKU-123</bdi></strong>؟<br/>لا يمكن حذف المنتجات المرتبطة بطلبات أو بسجل تحقق.')
  })

  it('renders DeliveryForm and PromotionForm as standalone full-screen record forms', () => {
    const deliveryHtml = renderToStaticMarkup(
      <AdminPreferencesProvider initialLocale="en">
        <DeliveryForm zone={{ code: 'cairo', active: true, fee: 65, daysMin: 2, daysMax: 4 }} />
      </AdminPreferencesProvider>,
    )
    expect(deliveryHtml).toContain('admin-record-form')
    expect(deliveryHtml).not.toContain('<details')

    const promoHtml = renderToStaticMarkup(
      <AdminPreferencesProvider initialLocale="en">
        <PromotionForm />
      </AdminPreferencesProvider>,
    )
    expect(promoHtml).toContain('admin-record-form')
    expect(promoHtml).not.toContain('<details')
  })

  it('uses admin-fullscreen on every dashboard subpage form and provides Create on create+edit modules', () => {
    const areaPage = readFileSync(join(process.cwd(), 'app/admin/(dashboard)/[...area]/page.tsx'), 'utf8')
    const management = readFileSync(join(process.cwd(), 'components/admin/catalog-management.tsx'), 'utf8')
    const deliveryFormPage = readFileSync(join(process.cwd(), 'app/admin/(dashboard)/delivery/[code]/page.tsx'), 'utf8')
    const promoFormPage = readFileSync(join(process.cwd(), 'app/admin/(dashboard)/promos/[...promo]/page.tsx'), 'utf8')
    const orderDetailPage = readFileSync(join(process.cwd(), 'app/admin/(dashboard)/orders/[number]/page.tsx'), 'utf8')
    const promosListPage = readFileSync(join(process.cwd(), 'app/admin/(dashboard)/promos/page.tsx'), 'utf8')

    expect(areaPage).toContain('admin-fullscreen')
    expect(areaPage).toContain('href="/admin/products/create/new"')
    expect(areaPage).toContain('<CatalogManagement')
    expect(management).toContain("href={'/admin' + route + '/create/new'}")
    expect(deliveryFormPage).toContain('admin-fullscreen')
    expect(promoFormPage).toContain('admin-fullscreen')
    expect(orderDetailPage).toContain('admin-fullscreen')
    expect(promosListPage).toContain('href="/admin/promos/create/new"')
    expect(promosListPage).toContain('copy.create')
  })
})
