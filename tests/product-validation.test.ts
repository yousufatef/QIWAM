import { describe, expect, it } from 'vitest'
import { factIssues, productRequestIssues } from '../components/admin/product-validation'
import { parseFieldIssues } from '../components/admin/validation'

describe('Product wizard validation', () => {
  it('targets only invalid or repeated facts and recomputes indices after removal', () => {
    const first = { code: 'protein', amount: 0 }
    const second = { code: 'protein', amount: NaN }
    expect(factIssues([first, second], 'en').map(issue => issue.path))
      .toEqual(['product.facts.1.code', 'product.facts.1.amount'])
    expect(factIssues([second], 'ar')).toEqual([{ path: 'product.facts.0.amount', message: expect.stringContaining('كمية') }])
    expect(factIssues([first], 'en')).toEqual([])
  })

  it('resolves catalog SKU errors and preserves nested schema paths', () => {
    const issues = parseFieldIssues(['INVALID_COMPARE_AT:second', 'INVALID_VARIANT_OPTION:second:size',
      'product.title.ar: Check this name.', 'INVALID_FLAVOR:removed'])
    const fields = productRequestIssues(issues, 'INVALID_CATALOG_PRODUCT', [{ sku: 'first' }, { sku: 'second' }], 'en')
    expect(fields.map(issue => issue.path)).toEqual(['product.variants.1.compareAt', 'product.variants.1.options.size', 'product.title.ar'])
    expect(fields[2].message).toBe('Check this name.')
    expect(productRequestIssues([], 'INVALID_BRAND', [], 'ar')[0]).toMatchObject({ path: 'product.brand', message: expect.stringContaining('علامة') })
  })
})
