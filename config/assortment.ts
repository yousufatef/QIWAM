import { categories } from './catalog.ts'

const variantsByType: Record<string, Array<{ flavor?: string; packTarget?: string }>> = {
  'whey-concentrate-blend': [
    { flavor: 'chocolate', packTarget: '850–900 g' }, { flavor: 'chocolate', packTarget: '1.7–2.3 kg' },
    { flavor: 'strawberry', packTarget: '850–900 g' }, { flavor: 'strawberry', packTarget: '1.7–2.3 kg' },
  ],
  'whey-isolate': [{ flavor: 'chocolate', packTarget: '900 g' }],
  'creatine-monohydrate': [{ flavor: 'unflavored', packTarget: '150 g' }, { flavor: 'unflavored', packTarget: '300 g' }],
  'caffeinated-powder': [{ flavor: 'fruit-punch', packTarget: '30 servings' }],
  'mass-gainer-powder': [{ flavor: 'chocolate', packTarget: '2.5–3 kg' }],
  'bcaa-powder': [{ flavor: 'fruit-punch', packTarget: '30 servings' }],
}

export const launchAssortment = Object.entries(categories).flatMap(([category, definition]) =>
  Object.entries(definition.types).map(([type, title]) => ({
    department: definition.department,
    category,
    type,
    title,
    variants: variantsByType[type] ?? [{}],
  })),
)

export function plannedVariants(product: { slug: string; category: string; type: string }) {
  const template = launchAssortment.find(item => item.type === product.slug && item.type === product.type && item.category === product.category)
  return template?.variants.map((option, index) => ({ ...option, key: template.type + '-' + (index + 1) }))
}
