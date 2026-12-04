import { describe, expect, it } from 'vitest'
import { readWishlist, toggleWishlist } from '../lib/catalog/wishlist'

describe('guest wishlist', () => {
  it('restores unique product slugs in save order and ignores corrupted entries', () => {
    expect(readWishlist('["whey-isolate",null,"fish-oil","whey-isolate","../admin"]'))
      .toEqual(['whey-isolate', 'fish-oil'])
    expect(readWishlist('{invalid')).toEqual([])
    expect(readWishlist('{"whey-isolate":true}')).toEqual([])
  })

  it('toggles a product without losing the other saved products', () => {
    const saved = toggleWishlist(['whey-isolate'], 'fish-oil')
    expect(readWishlist(JSON.stringify(saved))).toEqual(['whey-isolate', 'fish-oil'])
    expect(toggleWishlist(saved, 'whey-isolate')).toEqual(['fish-oil'])
  })
})
