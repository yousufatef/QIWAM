import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSearchHistory } from '../lib/catalog/search-history'
import { cleanSearchQuery, normalizeSearch, searchDebounceMs, searchKey, searchQueryLimit } from '../lib/catalog/search-query'
import { requestSearch } from '../lib/catalog/search-request'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('storefront search input and history', () => {
  it('normalizes whitespace, Arabic and English, and limits queries to the API contract', () => {
    expect(cleanSearchQuery('  Whey\n  Protein  ')).toBe('Whey Protein')
    expect(cleanSearchQuery('  وَاي\t بروتين  ')).toBe('وَاي بروتين')
    expect(normalizeSearch('إِيسُولَات ١٢')).toBe('ايسولات 12')
    expect(searchKey('  WHEY  Protein ')).toBe('whey protein')
    expect(searchKey(' \n\t ')).toBe('')
    expect(searchKey(' ـَ ')).toBe('')
    expect(cleanSearchQuery('أ'.repeat(searchQueryLimit + 1))).toHaveLength(searchQueryLimit)
  })

  it('reopens saved bilingual history, deduplicates normalized queries, and keeps five entries', () => {
    const data = new Map<string, string>()
    const storage = () => ({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    })
    const history = createSearchHistory(storage, 'recent')
    for (const query of ['whey  protein', ' whey protein ', 'إِيسُولَات', 'ايسولات', 'Hair', 'skin', 'لوسيون', 'creatine', ' \t ']) {
      history.remember(query)
    }
    const reopened = createSearchHistory(storage, 'recent')
    expect(reopened.read()).toEqual(['creatine', 'لوسيون', 'skin', 'Hair', 'ايسولات'])
    expect(reopened.remove('إيسولات')).toEqual(['creatine', 'لوسيون', 'skin', 'Hair'])
    expect(reopened.remember(' HAIR  ')).toEqual(['HAIR', 'creatine', 'لوسيون', 'skin'])
    expect(reopened.clear()).toEqual([])
    expect(history.read()).toEqual([])
    expect(data.has('recent')).toBe(false)
  })

  it('tolerates invalid and unavailable browser storage', () => {
    const corrupt = createSearchHistory(() => ({ getItem: () => '{invalid', setItem() {}, removeItem() {} }), 'recent')
    expect(corrupt.read()).toEqual([])
    const blocked = createSearchHistory(() => { throw new Error('Storage denied') }, 'recent')
    expect(blocked.remember('شامبو')).toEqual(['شامبو'])
    expect(blocked.read()).toEqual(['شامبو'])
    expect(blocked.clear()).toEqual([])
  })
})

describe('debounced catalog requests', () => {
  it('cancels a superseded timer and sends Arabic text to the existing catalog API', async () => {
    vi.useFakeTimers()
    const fetcher = vi.fn().mockResolvedValue(Response.json({ items: Array(25).fill(null), total: 25 }))
    vi.stubGlobal('fetch', fetcher)
    const receive = vi.fn()
    const cancel = requestSearch('whey', receive)
    await vi.advanceTimersByTimeAsync(searchDebounceMs - 1)
    expect(fetcher).not.toHaveBeenCalled()
    cancel()
    requestSearch('واي بروتين', receive)
    await vi.advanceTimersByTimeAsync(searchDebounceMs)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const url = new URL(fetcher.mock.calls[0][0], 'http://localhost')
    expect(url.pathname).toBe('/api/products')
    expect(url.searchParams.get('q')).toBe('واي بروتين')
    expect(receive.mock.calls[0][0].data).toMatchObject({ total: 25, items: Array(20).fill(null) })
  })

  it('aborts in-flight requests and ignores a late response even if fetch resolves after abort', async () => {
    vi.useFakeTimers()
    let finish: (response: Response) => void = () => {}
    const fetcher = vi.fn()
      .mockImplementationOnce(() => new Promise<Response>(resolve => { finish = resolve }))
      .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
    vi.stubGlobal('fetch', fetcher)
    const old = vi.fn()
    const current = vi.fn()
    const cancel = requestSearch('whey', old)
    await vi.advanceTimersByTimeAsync(searchDebounceMs)
    cancel()
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true)
    requestSearch('شامبو', current)
    await vi.advanceTimersByTimeAsync(searchDebounceMs)
    finish(Response.json({ items: [], total: 0 }))
    await vi.advanceTimersByTimeAsync(0)
    expect(old).not.toHaveBeenCalled()
    expect(current).toHaveBeenCalledWith({ kind: 'results', data: { items: [], total: 0 } })
  })

  it('reports HTTP failures so the overlay can offer retry', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 503 })))
    const receive = vi.fn()
    requestSearch('whey', receive)
    await vi.advanceTimersByTimeAsync(searchDebounceMs)
    expect(receive).toHaveBeenCalledWith({ kind: 'error' })
  })
})
