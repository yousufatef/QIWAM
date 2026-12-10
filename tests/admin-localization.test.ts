import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { adminCopy, translateAdmin, translateAdminError, translateAdminPath } from '../components/admin/copy'

function collectFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? collectFiles(path) : /\.[jt]sx?$/.test(entry.name) ? [path] : []
  })
}

describe('Admin shell and dashboard localization', () => {
  it('provides the same shell and dashboard keys for English and Arabic', () => {
    expect(Object.keys(adminCopy.en.shell).sort()).toEqual(Object.keys(adminCopy.ar.shell).sort())
    expect(Object.keys(adminCopy.en.dashboard).sort()).toEqual(Object.keys(adminCopy.ar.dashboard).sort())
    expect(Object.keys(adminCopy.en.error).sort()).toEqual(Object.keys(adminCopy.ar.error).sort())
    for (const section of ['routes', 'records', 'commerce', 'orders', 'orderDetail', 'orderActions', 'login'] as const) {
      expect(Object.keys(adminCopy.en[section]).sort()).toEqual(Object.keys(adminCopy.ar[section]).sort())
    }
  })

  it('has Arabic dashboard copy and localized administrative navigation', () => {
    expect(adminCopy.ar.dashboard.title).toMatch(/[\u0600-\u06FF]/)
    expect(adminCopy.ar.dashboard.intro).toMatch(/[\u0600-\u06FF]/)
    expect(adminCopy.ar.dashboard.productsDescription).toMatch(/[\u0600-\u06FF]/)
    expect(adminCopy.ar.shell.overview).toMatch(/[\u0600-\u06FF]/)
    expect(adminCopy.ar.shell.orders).toMatch(/[\u0600-\u06FF]/)
    expect(adminCopy.ar.error.notFoundTitle).toMatch(/[\u0600-\u06FF]/)
    expect(adminCopy.ar.error.notFoundDescription).toMatch(/[\u0600-\u06FF]/)
  })

  it('localizes server error fallbacks and validation field paths', () => {
    expect(translateAdminError('ar', 'SOME_SERVER_CODE')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdminError('ar', 'PRODUCT_IN_USE')).toContain('لا يمكن حذفه')
    expect(translateAdmin('ar', 'Deactivate')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdmin('ar', 'Upload image')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdmin('ar', 'Change')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdmin('ar', 'Add cover image')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdminError('ar', 'MEDIA_INVALID_IMAGE')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdminPath('ar', 'product.variants.0.sku')).toMatch(/[\u0600-\u06FF]/)
    expect(translateAdminPath('ar', 'product.variants.0.sku')).toContain('وحدات التخزين')
    expect(translateAdminPath('en', 'product.variants.0.sku')).toBe('product.variants.0.sku')
  })
  it('translates every literal Admin tr() call instead of silently falling back to English', () => {
    const files = [...collectFiles(join(process.cwd(), 'app/admin')), ...collectFiles(join(process.cwd(), 'components/admin'))]
    const phrases = new Set(files.flatMap(file => {
      const source = readFileSync(file, 'utf8')
      return [...source.matchAll(/\btr\('([^']+)'\)/g)].map(match => match[1])
    }))

    for (const phrase of phrases) {
      expect(translateAdmin('ar', phrase), `Arabic translation missing for: ${phrase}`).toMatch(/[\u0600-\u06FF]/)
    }
  })

  it('provides Arabic copy for every Admin copy entry', () => {
    const visit = (english: unknown, arabic: unknown, path = 'adminCopy'): void => {
      if (typeof english === 'string' && typeof arabic === 'string') {
        if (path === 'adminCopy.shell.language') {
          expect(arabic).toBe('English')
          return
        }
        if (english === 'SKU') {
          expect(arabic).toBe(english)
          return
        }
        expect(arabic, `Arabic copy missing for ${path}`).toMatch(/[\u0600-\u06FF]/)
        return
      }
      if (typeof english === 'object' && english !== null && typeof arabic === 'object' && arabic !== null) {
        for (const key of Object.keys(english)) {
          visit((english as Record<string, unknown>)[key], (arabic as Record<string, unknown>)[key], `${path}.${key}`)
        }
      }
    }

    visit(adminCopy.en, adminCopy.ar)
  })
})
