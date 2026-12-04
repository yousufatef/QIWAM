import { cleanSearchQuery, searchKey } from './search-query'

const historyLimit = 5
type StorageAccess = () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function createSearchHistory(storage: StorageAccess, key: string) {
  let fallback: string[] | undefined

  function read(): string[] {
    if (fallback) return fallback
    try {
      const data: unknown = JSON.parse(storage().getItem(key) ?? '[]')
      const unique = new Map<string, string>()
      if (Array.isArray(data)) for (const value of data) {
        if (typeof value !== 'string') continue
        const query = cleanSearchQuery(value)
        const normalized = searchKey(query)
        if (normalized && !unique.has(normalized)) unique.set(normalized, query)
        if (unique.size === historyLimit) break
      }
      return [...unique.values()]
    } catch {
      return []
    }
  }

  function write(queries: string[]) {
    try {
      if (queries.length) storage().setItem(key, JSON.stringify(queries))
      else storage().removeItem(key)
      fallback = undefined
    } catch {
      fallback = queries
    }
    return queries
  }

  function without(value: string, queries: string[]) {
    const normalized = searchKey(value)
    return queries.filter(query => searchKey(query) !== normalized)
  }

  return {
    read,
    remember(value: string) {
      const query = cleanSearchQuery(value)
      const queries = read()
      return searchKey(query) ? write([query, ...without(query, queries)].slice(0, historyLimit)) : queries
    },
    remove: (value: string) => write(without(value, read())),
    clear: () => write([]),
  }
}
