import type { filterCatalog } from './discovery'
import { searchDebounceMs, searchResultLimit } from './search-query'

export type SearchResults = { items: ReturnType<typeof filterCatalog>; total: number }
export type SearchResponse = { kind: 'results'; data: SearchResults } | { kind: 'error' }

export function requestSearch(query: string, respond: (result: SearchResponse) => void) {
  const controller = new AbortController()
  const signal = controller.signal
  const timer = setTimeout(async () => {
    try {
      const response = await fetch('/api/products?' + new URLSearchParams({ q: query }), { signal })
      if (!response.ok) throw Error('SEARCH_FAILED')
      const results: SearchResults = await response.json()
      if (!signal.aborted) respond({ kind: 'results', data: { total: results.total, items: results.items.slice(0, searchResultLimit) } })
    } catch {
      if (!signal.aborted) respond({ kind: 'error' })
    }
  }, searchDebounceMs)

  return () => {
    clearTimeout(timer)
    controller.abort()
  }
}
