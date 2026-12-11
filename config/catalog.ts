import type { Copy, ProductForm, TaxonomyRecord, Unit } from '../lib/catalog/types'

export const copy = (en: string, ar: string): Copy => ({ en, ar })

export const departments: Record<string, Copy> = {
  'sports-supplements': copy('Sports Supplements', 'المكملات الرياضية'),
  skincare: copy('Skincare', 'العناية بالبشرة'),
  'hair-care': copy('Hair Care', 'العناية بالشعر'),
  'personal-care': copy('Personal Care', 'العناية الشخصية'),
  'health-wellness': copy('Health & Wellness', 'الصحة والعافية'),
}

export const flavorLabels: Record<string, Copy> = {
  chocolate: copy('Chocolate', 'شوكولاتة'),
  strawberry: copy('Strawberry', 'فراولة'),
  'fruit-punch': copy('Fruit Punch', 'كوكتيل فواكه'),
  unflavored: copy('Unflavored', 'بدون نكهة'),
}

export const productForms: Record<ProductForm, Copy> = {
  powder: copy('Powder', 'مسحوق'), capsule: copy('Capsule', 'كبسولة'), tablet: copy('Tablet', 'قرص'),
  softgel: copy('Softgel', 'كبسولة هلامية'), liquid: copy('Liquid', 'سائل'), bar: copy('Bar', 'قطعة'),
  gel: copy('Gel', 'جل'), lotion: copy('Lotion', 'لوشن'), cream: copy('Cream', 'كريم'),
  spray: copy('Spray', 'بخاخ'), other: copy('Other', 'أخرى'),
}

export const goals: Record<string, Copy> = {
  'muscle-gain': copy('Muscle gain', 'زيادة الكتلة العضلية'),
  'weight-loss': copy('Weight loss', 'إنقاص الوزن'),
  'energy-performance': copy('Energy and performance', 'الطاقة والأداء'),
  recovery: copy('Recovery', 'الاستشفاء'),
  endurance: copy('Endurance', 'التحمل'),
  'general-health': copy('General health', 'الصحة العامة'),
}

type Attribute =
  | { label: Copy; kind: 'text' | 'boolean' }
  | { label: Copy; kind: 'number'; unit?: '%' }
  | { label: Copy; kind: 'single' | 'multiple'; choices: Record<string, Copy> }

export const attributes: Record<string, Attribute> = {
  skinType: { label: copy('Skin type', 'نوع البشرة'), kind: 'multiple', choices: {
    normal: copy('Normal', 'عادية'), dry: copy('Dry', 'جافة'), oily: copy('Oily', 'دهنية'),
    combination: copy('Combination', 'مختلطة'), sensitive: copy('Sensitive', 'حساسة'),
  } },
  fragranceFree: { label: copy('Fragrance free', 'خالٍ من العطر'), kind: 'boolean' },
  finish: { label: copy('Finish', 'المظهر النهائي'), kind: 'single', choices: {
    hydrating: copy('Hydrating', 'مرطب'), matte: copy('Matte', 'مطفي'),
    lightweight: copy('Lightweight', 'خفيف'), rich: copy('Rich', 'غني'),
  } },
  spf: { label: copy('SPF', 'عامل الحماية من الشمس'), kind: 'number' },
  spfPlus: { label: copy('SPF plus', 'عامل الحماية مع علامة +'), kind: 'boolean' },
  untinted: { label: copy('Untinted', 'غير ملون'), kind: 'boolean' },
  broadSpectrum: { label: copy('Broad spectrum', 'واسع الطيف'), kind: 'boolean' },
  waterResistance: { label: copy('Water resistance', 'مقاومة الماء'), kind: 'boolean' },
  serumConcern: { label: copy('Concern', 'الاهتمام بالبشرة'), kind: 'multiple', choices: {
    shine: copy('Visible shine', 'لمعان البشرة'), dullness: copy('Dullness', 'بهتان البشرة'),
    'uneven-tone': copy('Uneven-looking tone', 'مظهر لون غير موحد'),
  } },
  concentration: { label: copy('Label concentration', 'التركيز حسب الملصق'), kind: 'number', unit: '%' },
  hairConcern: { label: copy('Hair concern', 'احتياجات الشعر'), kind: 'multiple', choices: {
    dryness: copy('Dryness', 'الجفاف'), tangles: copy('Tangles', 'التشابك'), frizz: copy('Frizz', 'الهيشان'),
  } },
  hairType: { label: copy('Hair type', 'نوع الشعر'), kind: 'multiple', choices: {
    straight: copy('Straight', 'مفرود'), wavy: copy('Wavy', 'مموج'),
    curly: copy('Curly', 'مجعد'), coily: copy('Coily', 'شديد التجعد'),
  } },
  useMode: { label: copy('Use mode', 'طريقة الاستخدام'), kind: 'single', choices: {
    'rinse-out': copy('Rinse-out', 'يُشطف'), 'leave-in': copy('Leave-in', 'يُترك على الشعر'),
  } },
  underarmFunction: { label: copy('Function', 'الوظيفة'), kind: 'single', choices: {
    odor: copy('Odor control', 'التحكم في الرائحة'), sweat: copy('Sweat control', 'التحكم في التعرق'),
  } },
}

interface Category {
  department: string
  label: Copy
  types: Record<string, Copy>
  required: string[]
  optional: string[]
  facts: string[]
  serving: boolean
  flavor: boolean
}

function category(department: string, label: Copy, types: Record<string, Copy>, options: Partial<Omit<Category, 'department' | 'label' | 'types'>> = {}): Category {
  return { department, label, types, required: [], optional: [], facts: [], serving: false, flavor: false, ...options }
}

export const categories: Record<string, Category> = {
  'protein-powders': category('sports-supplements', copy('Protein Powders', 'مساحيق البروتين'), {
    'whey-concentrate-blend': copy('Whey Concentrate/Blend', 'واي بروتين مركز أو خليط'), 'whey-isolate': copy('Whey Isolate', 'واي بروتين معزول'),
  }, { facts: ['protein'], serving: true, flavor: true }),
  creatine: category('sports-supplements', copy('Creatine', 'الكرياتين'), { 'creatine-monohydrate': copy('Creatine Monohydrate', 'كرياتين مونوهيدرات') }, { facts: ['creatine-monohydrate'], serving: true, flavor: true }),
  'pre-workout': category('sports-supplements', copy('Pre-Workout', 'مكملات ما قبل التمرين'), { 'caffeinated-powder': copy('Caffeinated Pre-Workout Powder', 'مسحوق ما قبل التمرين بالكافيين') }, { facts: ['caffeine'], serving: true, flavor: true }),
  'mass-gainers': category('sports-supplements', copy('Mass Gainers', 'مكملات زيادة الوزن'), { 'mass-gainer-powder': copy('Mass-Gainer Powder', 'مسحوق زيادة الوزن') }, { facts: ['calories', 'protein'], serving: true, flavor: true }),
  'amino-acids': category('sports-supplements', copy('Amino Acids', 'الأحماض الأمينية'), { 'bcaa-powder': copy('BCAA Powder', 'مسحوق BCAA') }, { facts: ['bcaa'], serving: true, flavor: true }),
  'facial-cleansers': category('skincare', copy('Facial Cleansers', 'غسول الوجه'), {
    'gentle-hydrating': copy('Gentle Hydrating Cleanser', 'غسول لطيف مرطب'), 'gentle-foaming': copy('Gentle Foaming Cleanser', 'غسول رغوي لطيف'),
  }, { optional: ['skinType', 'fragranceFree'] }),
  'facial-moisturizers': category('skincare', copy('Facial Moisturizers', 'مرطبات الوجه'), {
    'lightweight-gel-cream': copy('Lightweight Gel-Cream', 'جل كريم خفيف'), 'rich-face-cream': copy('Rich Cream', 'كريم غني'),
  }, { optional: ['skinType', 'finish'] }),
  'facial-sunscreens': category('skincare', copy('Facial Sunscreens', 'واقيات الشمس للوجه'), {
    'hydrating-sunscreen': copy('Hydrating Facial Sunscreen', 'واقي شمس مرطب للوجه'), 'matte-sunscreen': copy('Matte Facial Sunscreen', 'واقي شمس مطفي للوجه'),
  }, { required: ['finish', 'spf', 'spfPlus', 'untinted'], optional: ['skinType', 'broadSpectrum', 'waterResistance'] }),
  'face-serums': category('skincare', copy('Face Serums', 'سيروم الوجه'), {
    niacinamide: copy('Niacinamide Serum', 'سيروم النياسيناميد'), 'vitamin-c': copy('Vitamin C Serum', 'سيروم فيتامين سي'),
  }, { optional: ['skinType', 'serumConcern', 'concentration'] }),
  shampoo: category('hair-care', copy('Shampoo', 'الشامبو'), { 'everyday-shampoo': copy('Gentle Everyday Shampoo', 'شامبو يومي لطيف') }, { optional: ['hairConcern', 'hairType'] }),
  conditioner: category('hair-care', copy('Conditioner', 'البلسم'), { 'detangling-conditioner': copy('Lightweight Detangling Conditioner', 'بلسم خفيف لفك التشابك') }, { required: ['useMode'], optional: ['hairConcern', 'hairType'] }),
  'leave-in-care': category('hair-care', copy('Leave-In Care', 'العناية التي تُترك على الشعر'), { 'leave-in-cream': copy('Moisturizing Leave-In Cream', 'كريم مرطب يُترك على الشعر') }, { required: ['useMode'], optional: ['hairConcern', 'hairType'] }),
  'body-cleansing': category('personal-care', copy('Body Cleansing', 'تنظيف الجسم'), { 'body-wash': copy('Gentle Daily Body Wash', 'غسول جسم يومي لطيف'), 'cleansing-bar': copy('Gentle Cleansing Bar', 'قطعة تنظيف لطيفة') }, { optional: ['fragranceFree'] }),
  'body-moisturizers': category('personal-care', copy('Body Moisturizers', 'مرطبات الجسم'), { 'body-lotion': copy('Lightweight Daily Body Lotion', 'لوشن جسم يومي خفيف'), 'body-cream': copy('Rich Body Cream for Dry Skin', 'كريم جسم غني للبشرة الجافة') }, { optional: ['fragranceFree', 'finish'] }),
  'underarm-care': category('personal-care', copy('Underarm Care', 'العناية تحت الإبط'), { deodorant: copy('Odor-control Deodorant', 'مزيل رائحة العرق'), antiperspirant: copy('Sweat-control Antiperspirant', 'مضاد للتعرق') }, { required: ['underarmFunction'], optional: ['fragranceFree'] }),
  'vitamins-multivitamins': category('health-wellness', copy('Vitamins & Multivitamins', 'الفيتامينات والفيتامينات المتعددة'), {
    multivitamin: copy('General Adult Multivitamin', 'فيتامينات متعددة للبالغين'), 'vitamin-d3': copy('Vitamin D3', 'فيتامين د٣'),
  }, { serving: true }),
  minerals: category('health-wellness', copy('Minerals', 'المعادن'), { 'magnesium-bisglycinate': copy('Magnesium Bisglycinate', 'مغنيسيوم بيسغليسينات') }, { serving: true, facts: ['elemental-magnesium'] }),
  'omega-3': category('health-wellness', copy('Omega-3', 'أوميغا ٣'), { 'fish-oil': copy('Omega-3 Fish Oil', 'زيت سمك أوميغا ٣') }, { serving: true, facts: ['epa', 'dha'] }),
}

const grams = ['g', 'mg', 'µg'] as const
export function defaultTaxonomy(): TaxonomyRecord[] {
  return [
    ...Object.entries(departments).map(([code, label], sortOrder) => ({ code, label, sortOrder, kind: 'department' as const, active: true })),
    ...Object.entries(categories).map(([code, { label, department }], sortOrder) => ({ code, label, department, sortOrder, kind: 'category' as const, active: true })),
  ]
}
const nutrition = (label: Copy, units: readonly Unit[] = grams, direction?: 'higher' | 'lower') => ({label, units, direction})
export const factDefinitions: Record<string, ReturnType<typeof nutrition>> = {
  calories: nutrition(copy('Energy', 'الطاقة'), ['kcal']),
  protein: nutrition(copy('Protein', 'البروتين'), grams, 'higher'),
  carbs: nutrition(copy('Carbohydrates', 'الكربوهيدرات')),
  sugar: nutrition(copy('Sugar', 'السكر'), grams, 'lower'),
  fat: nutrition(copy('Fat', 'الدهون')),
  'saturated-fat': nutrition(copy('Saturated fat', 'الدهون المشبعة'), grams, 'lower'),
  fiber: nutrition(copy('Fiber', 'الألياف'), grams, 'higher'),
  sodium: nutrition(copy('Sodium', 'الصوديوم'), grams, 'lower'),
  bcaa: nutrition(copy('BCAA', 'الأحماض الأمينية المتفرعة'), grams, 'higher'),
  leucine: nutrition(copy('Leucine', 'ليوسين'), grams, 'higher'),
  isoleucine: nutrition(copy('Isoleucine', 'آيزوليوسين')),
  valine: nutrition(copy('Valine', 'فالين')),
  glutamine: nutrition(copy('Glutamine', 'جلوتامين')),
  creatine: nutrition(copy('Creatine', 'كرياتين'), grams, 'higher'),
  'creatine-monohydrate': nutrition(copy('Creatine monohydrate', 'كرياتين مونوهيدرات'), grams, 'higher'),
  caffeine: nutrition(copy('Caffeine', 'الكافيين'), ['mg']),
  'beta-alanine': nutrition(copy('Beta-alanine', 'بيتا ألانين')),
  citrulline: nutrition(copy('Citrulline', 'سيترولين')),
  'l-carnitine': nutrition(copy('L-carnitine', 'إل كارنيتين')),
  'vitamin-a': nutrition(copy('Vitamin A', 'فيتامين أ'), [...grams, 'IU']),
  'vitamin-c': nutrition(copy('Vitamin C', 'فيتامين سي')),
  'vitamin-d3': nutrition(copy('Vitamin D3', 'فيتامين د٣'), [...grams, 'IU']),
  'vitamin-d': nutrition(copy('Vitamin D', 'فيتامين د'), [...grams, 'IU']),
  'vitamin-e': nutrition(copy('Vitamin E', 'فيتامين هـ'), [...grams, 'IU']),
  'vitamin-k': nutrition(copy('Vitamin K', 'فيتامين ك')),
  'vitamin-b1': nutrition(copy('Vitamin B1', 'فيتامين ب١')),
  'vitamin-b2': nutrition(copy('Vitamin B2', 'فيتامين ب٢')),
  'vitamin-b3': nutrition(copy('Vitamin B3', 'فيتامين ب٣')),
  'vitamin-b5': nutrition(copy('Vitamin B5', 'فيتامين ب٥')),
  'vitamin-b6': nutrition(copy('Vitamin B6', 'فيتامين ب٦')),
  'vitamin-b7': nutrition(copy('Biotin', 'بيوتين')),
  'vitamin-b9': nutrition(copy('Folate', 'فولات')),
  'vitamin-b12': nutrition(copy('Vitamin B12', 'فيتامين ب١٢')),
  calcium: nutrition(copy('Calcium', 'الكالسيوم')),
  iron: nutrition(copy('Iron', 'الحديد')),
  iodine: nutrition(copy('Iodine', 'اليود')),
  zinc: nutrition(copy('Zinc', 'الزنك')),
  selenium: nutrition(copy('Selenium', 'السيلينيوم')),
  copper: nutrition(copy('Copper', 'النحاس')),
  manganese: nutrition(copy('Manganese', 'المنغنيز')),
  chromium: nutrition(copy('Chromium', 'الكروم')),
  molybdenum: nutrition(copy('Molybdenum', 'الموليبدينوم')),
  phosphorus: nutrition(copy('Phosphorus', 'الفوسفور')),
  potassium: nutrition(copy('Potassium', 'البوتاسيوم')),
  chlorine: nutrition(copy('Chloride', 'الكلوريد')),
  'elemental-magnesium': nutrition(copy('Elemental magnesium', 'المغنيسيوم العنصري'), ['mg']),
  'magnesium-bisglycinate': nutrition(copy('Magnesium bisglycinate compound', 'مركب مغنيسيوم بيسغليسينات'), ['mg']),
  epa: nutrition(copy('EPA', 'حمض EPA'), ['mg']),
  dha: nutrition(copy('DHA', 'حمض DHA'), ['mg']),
  'fish-oil': nutrition(copy('Fish oil', 'زيت السمك'), grams),
  'omega-3': nutrition(copy('Total omega-3', 'إجمالي أوميغا ٣'), grams),
}
