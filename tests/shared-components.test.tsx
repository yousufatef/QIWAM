import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Button } from '../components/shared/button'
import { IconAction } from '../components/store/icons'

describe('shared Button', () => {
  it('renders a native button with safe button type and primary variant by default', () => {
    const html = renderToStaticMarkup(<Button>Save</Button>)
    expect(html).toBe('<button type="button" class="q-button q-button--primary">Save</button>')
  })

  it('preserves submit semantics and custom classes for secondary actions', () => {
    const html = renderToStaticMarkup(<Button type="submit" variant="secondary" className="catalog-save">Apply</Button>)
    expect(html).toBe('<button type="submit" class="q-button q-button--secondary catalog-save">Apply</button>')
  })

  it('keeps its label while marking and disabling a loading action', () => {
    const html = renderToStaticMarkup(<Button loading>Reviewing</Button>)
    expect(html).toContain('disabled=""')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('>Reviewing</button>')
  })
})

describe('shared IconAction', () => {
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
