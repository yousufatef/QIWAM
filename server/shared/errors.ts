export class CatalogError extends Error {
  constructor(
    public readonly status: 400 | 401 | 403 | 404 | 409 | 422 | 429,
    public readonly code: string,
    public readonly details?: unknown,
  ) {
    super(code)
  }
}
