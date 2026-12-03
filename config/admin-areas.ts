export const adminAreas = {
  departments: ['Departments', 'Manage the bilingual department pages and display order.'],
  categories: ['Categories', 'Manage category names, descriptions, and visibility.'],
  brands: ['Brands', 'Create or edit the brands available to the catalog.'],
  products: ['Products', 'Find drafts, edit published products, or start from an approved template.'],
  inventory: ['Inventory & pricing', 'Review recorded stock and price by SKU. Open the linked variant to make changes.'],
  attributes: ['Category attributes', 'Configure the optional attributes offered by each category.'],
  verification: ['Health & Wellness verification', 'Review exact-SKU evidence before making a Health & Wellness variant available.'],
} as const

export type AdminArea = keyof typeof adminAreas
