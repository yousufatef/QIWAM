export const searchQueryLimit = 120
export const searchResultLimit = 20
export const searchDebounceMs = 250

export function cleanSearchQuery(value: string) {
  return value.trim().replace(/\s+/gu, ' ').slice(0, searchQueryLimit).trimEnd()
}

export function normalizeSearch(value: string) {
  return value.toLowerCase().normalize('NFKC').replace(/[\u0640\u064b-\u065f\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16))
}

export function searchKey(value: string) {
  return normalizeSearch(cleanSearchQuery(value)).trim().replace(/\s+/gu, ' ')
}
