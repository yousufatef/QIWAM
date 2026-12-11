import type { Measure } from './types'

export function parseOptionMeasure(value: string): Measure | undefined {
  const normalized = value
    .replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - '٠'.charCodeAt(0)))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - '۰'.charCodeAt(0)))
    .replace(/٫/g, '.')
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|count|pcs?|كجم|كيلوجرام|جم|جرام|مل|ملليلتر|لتر|عدد|قطعة|قطع)\s*$/i.exec(normalized)
  if (!match) return undefined
  const amount = Number(match[1].replace(',', '.'))
  const unit = match[2].toLowerCase()
  if (!Number.isFinite(amount) || amount <= 0) return undefined
  const normalizedUnit = ['kg', 'كجم', 'كيلوجرام'].includes(unit) ? 'kg'
    : ['g', 'جم', 'جرام'].includes(unit) ? 'g'
      : ['ml', 'مل', 'ملليلتر'].includes(unit) ? 'mL'
        : ['l', 'لتر'].includes(unit) ? 'L' : 'count'
  if (normalizedUnit === 'count' && !Number.isInteger(amount)) return undefined
  return { amount, unit: normalizedUnit }
}
