import type { Copy, Locale, Measure, Variant } from './types'
import { copy, flavorLabels } from '../../config/catalog'
import { localized, normalizedMeasure } from './rules'
import { parseOptionMeasure } from './creation'

export const ui = {
  loading: copy('Loading…', 'جارٍ التحميل…'),
  catalog: copy('Shop all', 'تسوّق الكل'), compare: copy('Compare', 'قارن'), departments: copy('Departments', 'الأقسام'),
  all: copy('All', 'الكل'), category: copy('Category', 'الفئة'), brand: copy('Brand', 'العلامة التجارية'),
  categories: copy('Browse categories', 'تصفح الفئات'), brands: copy('Browse brands', 'تصفح العلامات التجارية'),
  form: copy('Product form', 'شكل المنتج'),
  goal: copy('Shopping goal', 'هدف التسوق'), type: copy('Product type', 'نوع المنتج'), flavor: copy('Flavor', 'النكهة'),
  price: copy('Price', 'السعر'), from: copy('From', 'ابتداءً من'), sort: copy('Sort', 'الترتيب'),
  availability: copy('Availability', 'التوفر'), inStock: copy('In stock', 'متوفر'), soldOut: copy('Out of stock', 'نفد المخزون'),
  offers: copy('Offers', 'العروض'), apply: copy('Apply', 'تطبيق'), clear: copy('Clear', 'مسح'),
  variant: copy('Pack and options', 'العبوة والخيارات'), pack: copy('Pack', 'العبوة'), packCount: copy('Units per pack', 'عدد الوحدات في العبوة'),
  servingSize: copy('Serving size', 'حجم الحصة'), servings: copy('Servings per container', 'عدد الحصص في العبوة'),
  perServing: copy('EGP per serving', 'جنيه لكل حصة'), ingredients: copy('Ingredients', 'المكونات'), directions: copy('Directions', 'طريقة الاستخدام'),
  warnings: copy('Warnings', 'التحذيرات'), facts: copy('Label facts', 'بيانات الملصق'), addCompare: copy('Add to compare', 'أضف للمقارنة'),
  removeCompare: copy('Remove from comparison', 'إزالة من المقارنة'), replace: copy('Replace the oldest product in your comparison?', 'استبدال أقدم منتج في المقارنة؟'),
  limited: copy('These categories differ. Only shared product details are shown.', 'الفئتان مختلفتان. تظهر تفاصيل المنتجات المشتركة فقط.'),
  selectTwo: copy('Choose two products to compare.', 'اختر منتجين للمقارنة.'),
  differences: copy('Differences only', 'الاختلافات فقط'), allRows: copy('All details', 'جميع التفاصيل'),
  choose: copy('Choose a product', 'اختر منتجًا'),
  search: copy('Search products', 'ابحث عن المنتجات'), results: copy('Results', 'النتائج'),
  emptyCompare: copy('No products selected', 'لم يتم اختيار منتجات'),
  bag: copy('Bag', 'الحقيبة'), addToBag: copy('Add to bag', 'أضف للحقيبة'),
  added: copy('Added to your bag.', 'تمت الإضافة إلى حقيبتك.'),
  unavailableQty: copy('The requested quantity is unavailable.', 'الكمية المطلوبة غير متاحة.'),
  cartError: copy('Could not verify the bag. Try again.', 'تعذر التحقق من الحقيبة. حاول مرة أخرى.'),
  refreshBag: copy('Check availability', 'تحقق من التوفر'),
  bagRefreshed: copy('Availability and prices checked.', 'تم التحقق من التوفر والأسعار.'),
  emptyBag: copy('Your bag is empty.', 'حقيبتك فارغة.'),
  removeFromBag: copy('Remove', 'إزالة'),
}

export const catalogEmptyCopy = {
  en: {
    catalogTitle: 'Something lovely is on its way',
    catalogSubtitle: "We're preparing our first collection.",
    sectionTitle: 'Nothing here yet',
    sectionSubtitle: 'This shelf is being restocked.',
    filtersTitle: 'No matches for these filters',
    filtersSubtitle: 'Try widening your search.',
    searchTitleBefore: 'Nothing found for “',
    searchTitleAfter: '”',
    browseCategories: 'Browse other categories',
    clearFilters: 'Clear filters',
    clearSearch: 'Clear search',
    searchSubtitle: 'Check the spelling or try a broader word.',
  },
  ar: {
    catalogTitle: 'شيء جميل في الطريق',
    catalogSubtitle: 'نحضّر مجموعتنا الأولى.',
    sectionTitle: 'لا شيء هنا بعد',
    sectionSubtitle: 'نعيد تجهيز هذا الرف.',
    filtersTitle: 'لا توجد نتائج لهذه الفلاتر',
    filtersSubtitle: 'جرّب توسيع نطاق البحث.',
    searchTitleBefore: 'لم نعثر على «',
    searchTitleAfter: '»',
    browseCategories: 'تصفّح فئات أخرى',
    clearFilters: 'مسح الفلاتر',
    clearSearch: 'مسح البحث',
    searchSubtitle: 'تحقّق من الإملاء أو جرّب كلمة أوسع.',
  },
}

export const sorts = {
  featured: copy('Featured', 'المميز'), newest: copy('Newest', 'الأحدث'),
  'price-asc': copy('Price: low to high', 'السعر: من الأقل للأعلى'),
  'price-desc': copy('Price: high to low', 'السعر: من الأعلى للأقل'),
  discount: copy('Biggest discount', 'أكبر خصم'),
  'per-serving': copy('Lowest price per serving', 'أقل سعر للحصة'),
  protein: copy('Most protein per serving', 'أعلى بروتين في الحصة'),
}
export const bands = {
  'under-500': copy('Under 500', 'أقل من ٥٠٠'), '500-1000': copy('500–999', '٥٠٠–٩٩٩'),
  '1000-2000': copy('1,000–2,000', '١٠٠٠–٢٠٠٠'), 'over-2000': copy('Over 2,000', 'أكثر من ٢٠٠٠'),
}
const units: Record<Measure['unit'], Copy> = {
  g: copy('g', 'جم'), kg: copy('kg', 'كجم'), mg: copy('mg', 'مجم'), 'µg': copy('µg', 'ميكروجم'),
  kcal: copy('kcal', 'سعر حراري'), IU: copy('IU', 'وحدة دولية'), mL: copy('mL', 'مل'), L: copy('L', 'لتر'), count: copy('units', 'وحدة'),
}
const number = new Intl.NumberFormat('en-EG', { maximumFractionDigits: 3 })
export const measure = (value: Measure | undefined, locale: Locale) => value ? number.format(value.amount) + ' ' + units[value.unit][locale] : ''
export const money = (value: number, locale: Locale) => new Intl.NumberFormat('en-EG', { maximumFractionDigits: 2 }).format(value) + (locale === 'ar' ? ' ج.م' : ' EGP')
export function stockAvailability(stock: Variant['stock'], locale: Locale) {
  if (stock === null || stock > 5) return ui.inStock[locale]
  if (stock <= 0) return ui.soldOut[locale]
  return locale === 'ar' ? 'المتبقي ' + new Intl.NumberFormat('ar-EG').format(stock) + ' فقط' : 'Only ' + stock + ' left'
}
export const pathFor = (locale: Locale, path = '/') => locale === 'ar' ? '/ar' + (path === '/' ? '' : path) : path
export const storefrontLocale = (segment: string): Locale | undefined => segment === '_en' ? 'en' : segment === 'ar' ? 'ar' : undefined
export function variantLabel(variant: Variant & { optionLabels?: Copy[]; flavorLabel?: Copy }, locale: Locale) {
  const label = localized(variant.label, locale)
  const packInLabel = label && variant.pack && parseOptionMeasure(label)
  const samePack = packInLabel && variant.pack && JSON.stringify(normalizedMeasure(packInLabel)) === JSON.stringify(normalizedMeasure(variant.pack))
  const parts = [
    label,
    variant.flavor && localized(variant.flavorLabel ?? flavorLabels[variant.flavor], locale),
    localized(variant.scent, locale),
    samePack ? '' : measure(variant.pack, locale),
    ...(variant.optionLabels ?? []).map(option => localized(option, locale)),
  ].filter(Boolean)
  return parts.join(' · ') || variant.sku
}
