import { describe, expect, it } from 'vitest'
import { createMutationQueue } from '../lib/catalog/bag-queue'

describe('bag mutation queue', () => {
  it('waits for validation before the next operation reads the bag', async () => {
    const enqueue = createMutationQueue()
    const items: string[] = []
    const first = enqueue(async () => {
      await Promise.resolve()
      items.push('first SKU')
    })
    const second = enqueue(() => {
      expect(items).toEqual(['first SKU'])
      items.push('second SKU')
    })
    await Promise.all([first, second])
    expect(items).toEqual(['first SKU', 'second SKU'])
  })

  it('continues after a rejected validation request', async () => {
    const enqueue = createMutationQueue()
    const failed = enqueue(() => { throw new Error('Unavailable') })
    const next = enqueue(() => 'saved')
    await expect(failed).rejects.toThrow('Unavailable')
    await expect(next).resolves.toBe('saved')
  })
})
