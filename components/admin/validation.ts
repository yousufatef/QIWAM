import { ar, en } from 'zod/locales'
import type { AdminLocale } from './copy'

export type FieldIssue = { path: string; message: string }

export function editorValidationOptions(locale: AdminLocale) {
  return { error: (locale === 'ar' ? ar() : en()).localeError }
}

export function editorFieldIssues(issues: readonly { path: readonly PropertyKey[]; message: string }[], prefix?: string): FieldIssue[] {
  return issues.map(issue => ({
    path: [prefix, ...issue.path].filter(part => part !== undefined).join('.'),
    message: issue.message,
  }))
}

export class AdminRequestError extends Error {
  constructor(message: string, public readonly fieldIssues: FieldIssue[] = []) {
    super(message)
    this.name = 'AdminRequestError'
  }
}

export function parseFieldIssues(details: unknown): FieldIssue[] {
  if (!Array.isArray(details)) return []
  return details.flatMap((detail: unknown) => {
    if (typeof detail !== 'string') return []
    const match = detail.match(/^([^:]+):\s*(.+)$/)
    return match ? [{ path: match[1], message: match[2] }] : []
  })
}

export function clearFieldIssuesForPath(issues: FieldIssue[], fieldPath: string): FieldIssue[] {
  return issues.filter(issue => issue.path !== fieldPath &&
    !issue.path.startsWith(fieldPath + '.') && !fieldPath.startsWith(issue.path + '.'))
}

export function fieldPathMatchesIssue(issuePath: string, fieldPath: string): boolean {
  return issuePath === fieldPath || issuePath.startsWith(fieldPath + '.') || fieldPath.startsWith(issuePath + '.')
}
