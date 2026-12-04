export function readWishlist(raw: string): string[] {
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value)
      ? [...new Set(value.filter((slug): slug is string => typeof slug === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)))]
      : []
  } catch {
    return []
  }
}

export function toggleWishlist(slugs: string[], slug: string) {
  return slugs.includes(slug) ? slugs.filter(item => item !== slug) : [...slugs, slug]
}
