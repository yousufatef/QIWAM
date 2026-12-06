import { describe, expect, it } from 'vitest'
import { stockAvailability } from '../lib/catalog/copy'

describe('product detail stock labels', () => {
  it.each([
    [null, 'In stock', 'متوفر'],
    [6, 'In stock', 'متوفر'],
    [5, 'Only 5 left', 'المتبقي ٥ فقط'],
    [1, 'Only 1 left', 'المتبقي ١ فقط'],
    [0, 'Out of stock', 'نفد المخزون'],
  ] as const)('renders stock %s in both storefront languages', (stock, en, ar) => {
    expect(stockAvailability(stock, 'en')).toBe(en)
    expect(stockAvailability(stock, 'ar')).toBe(ar)
  })
})
