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
export type TaxonomyRecord = { code: string; kind: TaxonomyKind; label: Copy; intro?: Copy; image?: Image; sortOrder: number; active: boolean }
export type SourcingData = {
  supplier?: string; brand?: string; sku?: string; barcode?: string
  packAmount?: number; packUnit?: 'g' | 'kg' | 'mL' | 'L' | 'count'
  price?: number; stock?: number; images?: string; labelEvidence?: string; regulatoryEvidence?: string; notes?: string
}
export type SourcingRecord = { data: SourcingData; updatedAt: string; updatedBy: string; verifiedAt?: string; verifiedBy?: string }
export type PlannedVariant = { key: string; flavor?: string; packTarget?: string; sourcing?: SourcingRecord }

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
  createdAt: string
  plannedVariants?: PlannedVariant[]
  demoFixture?: 'neon-development-v1'
  variants: Variant[]
}

export interface Variant {
  id: string
  sku: string
  launchSlot?: string
  demoFixture?: 'neon-development-v1'
  pack: Measure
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
  vitaminCSource?: { form: Copy; concentration: number; stabilityReference: string; claimsReference: string }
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

export type PublicProduct = Omit<Product, 'variants' | 'plannedVariants'> & {
  department: string
  previewOnly?: boolean
  variants: (Omit<Variant, 'vitaminCSource' | 'vitaminCReview' | 'launchSlot'> & {
    verifiedVitaminC?: { form: Copy; concentration: number }
  })[]
}
