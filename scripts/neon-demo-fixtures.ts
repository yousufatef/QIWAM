import { copy, departments } from '../config/catalog.ts'
import { neonDemoSkuPrefix, neonFixture } from '../config/demo.ts'
import type { AttributeValue, Fact, Measure, Product, Variant } from '../lib/catalog/types.ts'

const facts: Record<string, Fact[]> = {
  'whey-concentrate-blend': [{ code: 'protein', amount: 23, unit: 'g' }],
  'whey-isolate': [{ code: 'protein', amount: 25, unit: 'g' }],
  'creatine-monohydrate': [{ code: 'creatine-monohydrate', amount: 5, unit: 'g' }],
  'caffeinated-powder': [{ code: 'caffeine', amount: 150, unit: 'mg' }],
  'mass-gainer-powder': [{ code: 'calories', amount: 480, unit: 'kcal' }, { code: 'protein', amount: 28, unit: 'g' }],
  'bcaa-powder': [{ code: 'bcaa', amount: 6, unit: 'g' }],
  'multivitamin': [{ code: 'vitamin-c', amount: 60, unit: 'mg' }, { code: 'zinc', amount: 8, unit: 'mg' }],
  'vitamin-d3': [{ code: 'vitamin-d3', amount: 400, unit: 'IU' }],
  'magnesium-bisglycinate': [{ code: 'elemental-magnesium', amount: 100, unit: 'mg' }, { code: 'magnesium-bisglycinate', amount: 720, unit: 'mg' }],
  'fish-oil': [{ code: 'epa', amount: 180, unit: 'mg' }, { code: 'dha', amount: 120, unit: 'mg' }],
}
const attributes: Record<string, Record<string, AttributeValue>> = {
  'gentle-hydrating': { skinType: ['dry', 'sensitive'], fragranceFree: true },
  'gentle-foaming': { skinType: ['oily', 'combination'] },
  'lightweight-gel-cream': { finish: 'lightweight', skinType: ['normal', 'combination'] },
  'rich-face-cream': { finish: 'rich', skinType: ['dry'] },
  'hydrating-sunscreen': { finish: 'hydrating', spf: 50, spfPlus: true, untinted: true },
  'matte-sunscreen': { finish: 'matte', spf: 50, spfPlus: true, untinted: true },
  'niacinamide': { concentration: 5 },
  'vitamin-c': { concentration: 10 },
  'detangling-conditioner': { useMode: 'rinse-out' },
  'leave-in-cream': { useMode: 'leave-in' },
  deodorant: { underarmFunction: 'odor' },
  antiperspirant: { underarmFunction: 'sweat' },
}
const prices: Record<string, number> = {
  'whey-concentrate-blend': 1350, 'whey-isolate': 1850, 'creatine-monohydrate': 480, 'caffeinated-powder': 720,
  'mass-gainer-powder': 1650, 'bcaa-powder': 620, 'gentle-hydrating': 320, 'gentle-foaming': 295,
  'lightweight-gel-cream': 380, 'rich-face-cream': 420, 'hydrating-sunscreen': 480, 'matte-sunscreen': 490,
  niacinamide: 345, 'vitamin-c': 410, 'everyday-shampoo': 235, 'detangling-conditioner': 245, 'leave-in-cream': 285,
  'body-wash': 210, 'cleansing-bar': 85, 'body-lotion': 250, 'body-cream': 300, deodorant: 170, antiperspirant: 195,
  multivitamin: 295, 'vitamin-d3': 150, 'magnesium-bisglycinate': 330, 'fish-oil': 365,
}
const disclaimer = copy('Synthetic label and shopping data for software testing only. No product, supplier, formulation or authorization is represented.',
  'بيانات ملصق وتسوق اصطناعية لاختبار البرنامج فقط. لا تمثل منتجًا أو موردًا أو تركيبة أو ترخيصًا حقيقيًا.')
const illustration = copy('Illustrative development packaging', 'عبوة توضيحية للتطوير')

function packFor(type: string, department: string, option: { packTarget?: string }): Measure {
  const target = option.packTarget
  if (target === '1.7–2.3 kg') return { amount: 1.8, unit: 'kg' }
  if (target === '2.5–3 kg') return { amount: 2.72, unit: 'kg' }
  if (target?.endsWith(' g')) return { amount: Number.parseFloat(target), unit: 'g' }
  if (department === 'health-wellness') return { amount: 30, unit: 'count' }
  if (department === 'sports-supplements') return { amount: 300, unit: 'g' }
  if (type === 'cleansing-bar') return { amount: 90, unit: 'g' }
  if (['niacinamide', 'vitamin-c'].includes(type)) return { amount: 30, unit: 'mL' }
  if (type.includes('sunscreen') || ['deodorant', 'antiperspirant'].includes(type)) return { amount: 50, unit: 'mL' }
  return { amount: type === 'body-wash' ? 400 : 250, unit: 'mL' }
}

export function fixtureProduct(original: Product, department: string, ids: string[]): Product {
  const { type } = original
  const name = departments[department]
  const sports = department === 'sports-supplements'
  const wellness = department === 'health-wellness'
  const rich = type === 'body-cream'
  const option = { key: type, packTarget: undefined, flavor: type === 'creatine-monohydrate' ? 'unflavored' :
    ['caffeinated-powder', 'bcaa-powder'].includes(type) ? 'fruit-punch' :
      ['whey-concentrate-blend', 'whey-isolate', 'mass-gainer-powder'].includes(type) ? 'chocolate' : undefined }
  return {
    ...original,
    brand: 'qawam-demo-' + department,
    active: true,
    demoFixture: neonFixture,
    badge: copy('Development fixture', 'بيانات تجريبية'),
    subtitle: copy(name.en + ' catalog sample', 'نموذج من قسم ' + name.ar),
    description: copy(
      original.title.en + ' is a labeled development example in ' + name.en + '. Use this listing to review local product details, pack selection, pricing and availability.',
      original.title.ar + ' مثال تجريبي ضمن قسم ' + name.ar + '. اعرض تفاصيل المنتج والعبوة والسعر والتوفر لمراجعة تجربة التسوق.'),
    warnings: disclaimer,
    directions: copy('Use this listing to test storefront controls only.', 'استخدم هذا العرض لاختبار واجهة المتجر فقط.'),
    attributes: attributes[type] ?? {},
    images: [{ url: '/demo/' + department + '.webp', alt: illustration }],
    ...(original.category === 'body-moisturizers' ? {
      texture: rich ? copy('Rich cream sample', 'مثال لكريم غني') : copy('Fluid lotion sample', 'مثال للوشن خفيف'),
      skinFeel: rich ? copy('Rich-feel example', 'مثال لملمس غني') : copy('Light-feel example', 'مثال لملمس خفيف'),
      intendedUse: copy('Display example for body care', 'مثال عرض للعناية بالجسم'),
    } : {}),
    goals: sports ? [type === 'caffeinated-powder' ? 'energy-performance' : type === 'bcaa-powder' ? 'recovery' : 'muscle-gain'] : [],
    facts: facts[type] ?? [],
    featured: ['whey-concentrate-blend', 'gentle-hydrating', 'everyday-shampoo', 'body-wash', 'fish-oil'].includes(type),
    variants: ids.slice(0, 1).map((id, index): Variant => {
      const pack = packFor(type, department, option)
      const price = prices[type]
      const sportGrams = type === 'creatine-monohydrate' ? 5 : ['caffeinated-powder', 'bcaa-powder'].includes(type) ? 10 :
        type === 'mass-gainer-powder' ? 120 : 30
      const servingSize = sports ? copy('Example serving (' + sportGrams + ' g)', 'حصة توضيحية (' + sportGrams + ' جم)') :
        wellness ? copy('One example unit', 'وحدة واحدة لأغراض العرض') : undefined
      return {
        id, sku: neonDemoSkuPrefix + type.toUpperCase(), demoFixture: neonFixture,
        pack, flavor: option.flavor, packCount: wellness ? pack.amount : undefined, servingSize,
        servings: sports ? Math.floor(pack.amount * (pack.unit === 'kg' ? 1000 : 1) / sportGrams) : wellness ? pack.amount : undefined,
        scent: department === 'personal-care' ? copy('Demo fragrance-free option', 'خيار تجريبي بدون عطر') : undefined,
        price, compareAt: ['whey-concentrate-blend', 'body-wash', 'matte-sunscreen'].includes(type) ? price + 60 : undefined,
        stock: 12,
        images: [], sortOrder: index, active: true,
        vitaminCEvidence: type === 'vitamin-c' ? {
          form: copy('Ascorbic acid (test value)', 'حمض الأسكوربيك (قيمة اختبار)'), concentration: 10,
          stabilityReference: 'TEST ONLY · stability field fixture', claimsReference: 'TEST ONLY · content field fixture',
        } : undefined,
      }
    }),
  }
}
