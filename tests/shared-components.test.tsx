import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button } from '../components/shared/button'
import { IconAction } from '../components/store/icons'
import { FormControl, FormField } from '../components/shared/form-field'
import { ConfirmDialog } from '../components/shared/confirm-dialog'

describe('shared Button', () => {
  it('renders a native button with safe button type and primary variant by default', () => {
    const html = renderToStaticMarkup(<Button>Save</Button>)
    expect(html).toBe('<button type="button" class="q-button q-button--primary">Save</button>')
  })

  it('preserves submit semantics and custom classes for secondary actions', () => {
    const html = renderToStaticMarkup(<Button type="submit" variant="secondary" className="catalog-save">Apply</Button>)
    expect(html).toBe('<button type="submit" class="q-button q-button--secondary catalog-save">Apply</button>')
  })

  it('renders destructive actions through an accessible native confirmation dialog', () => {
    const html = renderToStaticMarkup(
      <ConfirmDialog title="Remove this item?" confirmLabel="Remove" cancelLabel="Cancel" onConfirm={() => undefined}>
        {open => <Button type="button" onClick={open}>Open confirmation</Button>}
      </ConfirmDialog>,
    )
    expect(html).toContain('<dialog')
    expect(html).toContain('aria-labelledby=')
    expect(html).toContain('<h2')
    expect(html).toContain('Remove this item?')
    expect(html).toContain('q-button--destructive')
    expect(html).toContain('Open confirmation')
  })

  it('keeps its label while marking and disabling a loading action', () => {
    const html = renderToStaticMarkup(<Button loading>Reviewing</Button>)
    expect(html).toContain('disabled=""')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('>Reviewing</button>')
  })

  it('preserves an explicit busy state without showing the loading spinner', () => {
    const html = renderToStaticMarkup(<Button aria-busy="true">Adding</Button>)
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('>Adding</button>')
    expect(html).not.toContain('q-spinner--button')
  })

  it('preserves an explicit idle state', () => {
    const html = renderToStaticMarkup(<Button aria-busy={false}>Ready</Button>)
    expect(html).toContain('aria-busy="false"')
  })
})

describe('shared IconAction', () => {
  it('replaces its icon with a centered spinner while loading', () => {
    const html = renderToStaticMarkup(<IconAction icon="add" label="Add item" loading onClick={() => undefined} />)
    expect(html).toContain('class="q-spinner-wrap q-spinner--button"')
    expect(html).not.toContain('class="store-icon"')
  })

  it('shows a success check instead of the original action icon', () => {
    const html = renderToStaticMarkup(<IconAction icon="heart" label="Save item" pressed success onClick={() => undefined} />)
    expect(html).toContain('aria-pressed="true"')
    expect(html).toContain('d="m5 12 4 4L19 6"')
    expect(html).not.toContain('d="M20.8 8.6')
  })

  it('disables a busy button while retaining its accessible name', () => {
    const html = renderToStaticMarkup(<IconAction icon="add" label="Add item" loading onClick={() => undefined} />)
    expect(html).toContain('disabled=""')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('aria-label="Add item"')
  })

  it('keeps link actions as anchors with accessible names', () => {
    const html = renderToStaticMarkup(<IconAction icon="edit" label="Edit product" href="/admin/products" />)
    expect(html).toMatch(/<a\b[^>]*href="\/admin\/products"/)
    expect(html).toContain('aria-label="Edit product"')
  })
})

describe('shared form field', () => {
  it('associates a visible label with the native control', () => {
    const html = renderToStaticMarkup(<FormField id="customer-name" label="Customer name" required><FormControl><input name="customerName" /></FormControl></FormField>)
    expect(html).toContain('for="customer-name"')
    expect(html).toContain('id="customer-name"')
    expect(html).toContain('name="customerName"')
    expect(html).toContain('required=""')
    expect(html).toContain('aria-hidden="true"> *</span>')
  })

  it('associates helper text and validation errors without clipping long messages', () => {
    const html = renderToStaticMarkup(<FormField id="address" label="العنوان بالتفصيل" dir="rtl" description="Building, street, and apartment details" error="This address is too short. Please include the building, street, and apartment details."><FormControl><textarea /></FormControl></FormField>)
    expect(html).toContain('dir="rtl"')
    expect(html).toContain('aria-describedby="address-description address-message"')
    expect(html).toContain('aria-invalid="true"')
    expect(html).toContain('id="address-description"')
    expect(html).toContain('id="address-message"')
    expect(html).toContain('This address is too short.')
  })

  it('indicates optional fields and propagates disabled behavior', () => {
    const html = renderToStaticMarkup(<FormField label="Email" disabled><FormControl><input type="email" /></FormControl></FormField>)
    expect(html).toContain('(optional)')
    expect(html).toContain('disabled=""')
    expect(html).toContain('aria-describedby=')
  })

  it('renders the caller-provided optional marker for Arabic fields', () => {
    const html = renderToStaticMarkup(<FormField label="البريد الإلكتروني" optionalLabel="اختياري" dir="rtl"><FormControl><input type="email" /></FormControl></FormField>)
    expect(html).toContain('(اختياري)')
    expect(html).not.toContain('(optional)')
    expect(html).toContain('dir="rtl"')
  })

  it('supports English LTR and Arabic RTL while preserving caller direction', () => {
    const english = renderToStaticMarkup(<FormField label="Email" dir="ltr"><FormControl><input dir="auto" /></FormControl></FormField>)
    const arabic = renderToStaticMarkup(<FormField label="البريد الإلكتروني" dir="rtl"><FormControl><input /></FormControl></FormField>)
    expect(english).toContain('dir="ltr"')
    expect(english).toContain('dir="auto"')
    expect(arabic).toContain('dir="rtl"')
    expect(arabic).toContain('البريد الإلكتروني')
  })
})
