import { describe, expect, it } from 'vitest'
import {
  AdminRequestError,
  clearFieldIssuesForPath,
  fieldPathMatchesIssue,
  parseFieldIssues,
} from '../components/admin/validation'

describe('Admin catalog validation paths', () => {
  it('parses server validation paths and keeps non-field details out of the field list', () => {
    expect(parseFieldIssues([
      'product.title.ar: Too long',
      'product.variants.0.pack: Pack count must be a whole number',
      'STALE_VERSION',
      { message: 'not a path string' },
    ])).toEqual([
      { path: 'product.title.ar', message: 'Too long' },
      { path: 'product.variants.0.pack', message: 'Pack count must be a whole number' },
    ])
  })

  it('retains parsed field issues on the request error', () => {
    const issues = parseFieldIssues(['product.title.en: Required'])
    const error = new AdminRequestError('INVALID_REQUEST', issues)
    expect(error).toMatchObject({
      name: 'AdminRequestError',
      fieldIssues: [{ path: 'product.title.en', message: 'Required' }],
    } satisfies Partial<AdminRequestError>)
  })

  it('clears only errors matching a corrected field or its parent schema path', () => {
    const issues = [
      { path: 'product.title.en', message: 'Required' },
      { path: 'product.variants.0.pack', message: 'Invalid pack' },
      { path: 'product.country', message: 'Unsupported value' },
    ]

    expect(clearFieldIssuesForPath(issues, 'product.title.en')).toEqual(issues.slice(1))
    expect(clearFieldIssuesForPath(issues, 'product.variants.0.pack.amount')).toEqual([issues[0], issues[2]])
    expect(clearFieldIssuesForPath(issues, 'product.category')).toEqual(issues)
  })

  it('matches validation summaries to exact fields and nested controls', () => {
    expect(fieldPathMatchesIssue('product.title.en', 'product.title.en')).toBe(true)
    expect(fieldPathMatchesIssue('product.variants.0.pack', 'product.variants.0.pack.amount')).toBe(true)
    expect(fieldPathMatchesIssue('product.title.en', 'product.title.ar')).toBe(false)
  })
})
