import type { FieldIssue } from './validation'
import type { AdminLocale } from './copy'

/** Catalog rules report SKU-based codes, while schema errors already use input paths. */
export function productRequestIssues(issues: FieldIssue[], error: string, variants: readonly { sku: string }[], locale: AdminLocale): FieldIssue[] {
  const text = (en: string, ar: string) => locale === 'ar' ? ar : en
  if (error === 'INVALID_BRAND') return [{ path: 'product.brand', message: text('Choose an available brand or leave it empty.', 'اختر علامة تجارية متاحة أو اتركها فارغة.') }]
  if (error === 'CATEGORY_NOT_FOUND') return [{ path: 'product.category', message: text('Choose an available category.', 'اختر فئة متاحة.') }]
  return issues.flatMap(({ path, message }) => {
    if (path.startsWith('product.')) return [{ path, message }]
    if (path === 'INVALID_ATTRIBUTE') return [{ path: 'product.attributes.' + message, message: text('Check this attribute.', 'راجع قيمة السمة.') }]
    const [sku, code] = message.split(':')
    const index = variants.findIndex(variant => variant.sku === sku)
    if (index === -1) return []
    const prefix = 'product.variants.' + index + '.'
    if (path === 'INVALID_COMPARE_AT') return [{ path: prefix + 'compareAt', message: text('Enter an original price above the selling price.', 'أدخل سعرًا أصليًا أعلى من سعر البيع.') }]
    if (path === 'INVALID_FLAVOR') return [{ path: prefix + 'flavor', message: text('Choose an available flavor.', 'اختر نكهة متاحة.') }]
    if (path === 'INVALID_VARIANT_OPTION' && code) return [{ path: prefix + 'options.' + code, message: text('Check this option.', 'راجع هذا الخيار.') }]
    return []
  })
}

export function factIssues(facts: readonly { code: string; amount: number }[], locale: AdminLocale) {
  const issues: FieldIssue[] = []
  const codes = new Set<string>()
  facts.forEach(({ code, amount }, index) => {
    const prefix = 'product.facts.' + index
    if (codes.has(code)) issues.push({ path: prefix + '.code', message: locale === 'ar'
      ? 'اختر حقيقة أخرى. لا يمكن تكرار الحقيقة.' : 'Choose another fact. Each fact can appear only once.' })
    codes.add(code)
    if (!Number.isFinite(amount) || amount < 0) issues.push({ path: prefix + '.amount', message: locale === 'ar'
      ? 'أدخل كمية تساوي صفرًا أو أكثر.' : 'Enter an amount of zero or more.' })
  })
  return issues
}
