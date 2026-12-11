export type Locale = 'en' | 'ar'
export type Copy = Record<Locale, string>
export type Unit = 'g' | 'kg' | 'mg' | 'µg' | 'kcal' | 'IU' | 'mL' | 'L' | 'count'
export type Measure = { amount: number; unit: Unit }
export type AttributeValue = string | string[] | number | boolean
export type Fact = Measure & { code: string }
export type Image = { url: string; publicId?: string; alt: Copy }
export type Role = 'owner' | 'staff'
export type Actor = { id: string; role: Role }
export type ProductForm = 'powder' | 'capsule' | 'tablet' | 'softgel' | 'liquid' | 'bar' | 'gel' | 'lotion' | 'cream' | 'spray' | 'other'
export type TaxonomyKind = 'department' | 'category'
export type TaxonomyRecord = { code: string; kind: TaxonomyKind; label: Copy; intro?: Copy; image?: Image; sortOrder: number; active: boolean; slug?: string; department?: string; defaultType?: string }
export type AttributeKind = 'text' | 'number' | 'boolean' | 'single' | 'multiple'
export type AttributeDefinition = { label: Copy; kind: AttributeKind; choices?: Record<string, Copy>; unit?: string }
export type AttributeAssignment = { attribute: string; scope: 'product' | 'variant'; required: boolean; sortOrder: number }
export type CategoryPolicy = { facts: string[]; serving: boolean; flavor: boolean; wellness: boolean; pack: boolean; defaultType?: string }
export type CatalogCategory = CategoryPolicy & { department: string; label: Copy; types: Record<string, Copy>; required: string[]; optional: string[]; assignments?: AttributeAssignment[] }
export type CatalogContext = { categories: Record<string, CatalogCategory>; attributes: Record<string, AttributeDefinition> }
export type ProductStatus = 'draft' | 'active' | 'inactive' | 'archived'
export type VariantStatus = 'active' | 'inactive' | 'archived'
export interface Product {
  id: string
  slug: string
  category: string
  type: string
  form?: ProductForm
  brand?: string
  title: Copy
  description: Copy
  subtitle?: Copy
  badge?: Copy
  ingredients?: Copy
  directions?: Copy
  warnings?: Copy
  texture?: Copy
  skinFeel?: Copy
  intendedUse?: Copy
  country?: string
  images: Image[]
  goals: string[]
  attributes: Record<string, AttributeValue>
  facts: Fact[]
  servingSize?: Copy
  servings?: number
  featured: boolean
  imported: boolean
  vegan?: boolean
  sortOrder: number
  active: boolean
  status?: ProductStatus
  wellnessRequired?: boolean
  createdAt: string
  demoFixture?: 'neon-development-v1'
  variants: Variant[]
}

export interface Variant {
  id: string
  sku: string
  label?: Copy
  demoFixture?: 'neon-development-v1'
  pack?: Measure
  packCount?: number
  flavor?: string
  scent?: Copy
  servingSize?: Copy
  servings?: number
  facts?: Fact[]
  price: number
  compareAt?: number
  stock: number | null
  bestBefore?: string
  images: Image[]
  sortOrder: number
  active: boolean
  status?: VariantStatus
  options?: Record<string, AttributeValue>
  vitaminCEvidence?: { form: Copy; concentration: number; stabilityReference: string; claimsReference: string }
  vitaminCReview?: { fingerprint: string; approvedBy: string; approvedAt: string }
}

export interface Verification {
  variantId: string
  fingerprint: string
  classification: string
  authorization: string
  labelReference: string
  warnings: string
  allowedClaims: string
  channelEvidence: string
  extraEvidence?: string
  expiresOn?: string
  status: 'pending' | 'approved' | 'rejected'
  approvedBy?: string
  approvedAt?: string
  fixture?: 'neon-development-v1'
}

export type PublicProduct = Omit<Product, 'variants'> & {
  department: string
  categorySlug?: string
  departmentSlug?: string
  brandSlug?: string
  categoryLabel?: Copy
  typeLabel?: Copy
  attributeDefinitions?: Record<string, AttributeDefinition>
  previewOnly?: boolean
  variants: (Omit<Variant, 'vitaminCEvidence' | 'vitaminCReview'> & {
    verifiedVitaminC?: { form: Copy; concentration: number }
    optionLabels?: Copy[]
    flavorLabel?: Copy
  })[]
}
