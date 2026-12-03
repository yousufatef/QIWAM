import { SITE } from '@/config/site'

export const admin = {
  login: 'Admin sign-in', email: 'Email', password: 'Password', signIn: 'Sign in', signOut: 'Sign out',
  catalog: 'Catalog management', drafts: 'Approved assortment templates', edit: 'Edit', newProduct: 'New product',
  taxonomy: 'Departments and categories', saveTaxonomy: 'Save display settings',
  published: 'Published', draft: 'Draft', category: 'Category', type: 'Product type', slug: 'Product slug',
  brand: 'Brand', brandName: 'Brand display name', addBrand: 'Save brand', attributes: 'Attributes',
  apply: 'Save assignments', verification: 'SKU verification', evidence: 'Submit evidence',
  approve: 'Approve verification', reject: 'Reject verification', save: 'Save product', saved: 'Saved.',
  variant: 'Variant', variants: 'Variants', addVariant: 'Add variant', remove: 'Remove',
  active: 'Active', sku: 'SKU', pack: 'Net content', unit: 'Unit', packCount: 'Units per pack',
  flavor: 'Flavor', scent: 'Scent', price: 'Price (EGP)', compareAt: 'Compare-at price (EGP)',
  stock: 'Stock', unlimited: 'Unlimited stock', servingSize: 'Serving size', servings: 'Servings per container',
  order: 'Display order', bestBefore: 'Best-before date', facts: 'Label facts', inherit: 'Use shared product label facts',
  addFact: 'Add fact', factsCode: 'Label fact', amount: 'Amount', choose: 'Select', none: 'None',
  yes: 'Yes', no: 'No', english: 'English', arabic: 'Arabic', images: 'Images',
  imageUrl: 'Image URL', addImage: 'Add image', alt: 'Image description', goals: 'Shopping goals',
  featured: 'Featured', imported: 'Imported', vegan: 'Vegan', country: 'Country',
  title: 'Title', description: 'Description', subtitle: 'Subtitle', badge: 'Badge', ingredients: 'Ingredients',
  directions: 'Directions', warnings: 'Warnings', texture: 'Texture', skinFeel: 'Skin feel', intendedUse: 'Intended use',
  vitaminC: 'Vitamin C sourcing verification', form: 'Verified form', concentration: 'Concentration (%)',
  stability: 'Stability evidence', claims: 'Claims evidence', failed: 'The request failed.', updatedEvidence: 'Review saved.',
  pending: 'Pending review', approved: 'Approved', rejected: 'Rejected', stale: 'Approval no longer matches this SKU.',
  auditHint: 'Save the exact SKU as inactive before submitting evidence. After approval, activate the SKU and publish the product.',
}
export const evidenceLabels = {
  classification: 'Egyptian product classification', authorization: 'Registration or authorization reference',
  labelReference: 'Exact Egyptian-market label evidence', warnings: 'Verified warnings', allowedClaims: 'Permitted claims',
  channelEvidence: 'Qawam sales channel eligibility evidence', extraEvidence: 'Additional evidence',
}

export async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/admin' + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'x-requested-with': SITE.csrfValue },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  })
  const result = await response.json()
  if (!response.ok) {
    const detail = Array.isArray(result.error?.details) ? result.error.details.join(', ') : result.error?.details
    throw new Error([result.error?.code ?? admin.failed, typeof detail === 'string' ? detail : undefined].filter(Boolean).join(' · '))
  }
  return result as T
}
