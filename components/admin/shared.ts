import { SITE } from '@/config/site'
import { AdminRequestError, parseFieldIssues } from './validation'
import type { Image } from '@/lib/catalog/types'

export const admin = {
  login: 'Admin sign-in', email: 'Email', password: 'Password', signIn: 'Sign in', signOut: 'Sign out',
  catalog: 'Catalog management', drafts: 'Approved assortment templates', edit: 'Edit', newProduct: 'New product',
  taxonomy: 'Departments and categories', saveTaxonomy: 'Save display settings',
  published: 'Published', draft: 'Draft', category: 'Category', type: 'Product type', slug: 'Product slug',
  brand: 'Brand', brandName: 'Brand display name', addBrand: 'Save brand', attributes: 'Attributes',
  apply: 'Save assignments', verification: 'Health & Wellness review', evidence: 'Submit evidence',
  approve: 'Approve verification', reject: 'Reject verification', save: 'Save product', saved: 'Saved.',
  variant: 'Variant', variants: 'Variants', addVariant: 'Add variant', remove: 'Remove',
  active: 'Active', sku: 'SKU', pack: 'Net content', unit: 'Unit', packCount: 'Units per pack',
  flavor: 'Flavor', scent: 'Scent', price: 'Current selling price (EGP)', compareAt: 'Original price before discount (EGP, optional)',
  stock: 'Stock', unlimited: 'Unlimited stock', servingSize: 'Serving size', servings: 'Servings per container',
  order: 'Display order', bestBefore: 'Best-before date', facts: 'Label facts', inherit: 'Use shared product label facts',
  addFact: 'Add fact', factsCode: 'Label fact', amount: 'Amount', choose: 'Select', none: 'None',
  yes: 'Yes', no: 'No', english: 'English', arabic: 'Arabic', images: 'Images',
  imageUrl: 'Image URL', addImage: 'Add image', uploadImage: 'Upload image', uploadingImage: 'Uploading image…',
  imageUploaded: 'Image uploaded. Save the form to keep it.', imageFormats: 'JPG, PNG or WebP. Maximum size 4 MB.',
  imageTooLarge: 'Image exceeds the 4 MB limit.', moveImageEarlier: 'Move image earlier', moveImageLater: 'Move image later',
  alt: 'Image description', goals: 'Shopping goals',
  featured: 'Featured', imported: 'Imported', vegan: 'Vegan', country: 'Country',
  title: 'Title', description: 'Description', subtitle: 'Subtitle', badge: 'Badge', ingredients: 'Ingredients',
  directions: 'Directions', warnings: 'Warnings', texture: 'Texture', skinFeel: 'Skin feel', intendedUse: 'Intended use',
  vitaminC: 'Vitamin C evidence', form: 'Form on product label', concentration: 'Concentration (%)',
  stability: 'Stability evidence', claims: 'Claims evidence', failed: 'The request failed.', updatedEvidence: 'Review saved.',
  pending: 'Pending review', approved: 'Approved', rejected: 'Rejected', stale: 'Approval no longer matches this product option.',
  auditHint: 'Save the product option as inactive before submitting evidence. After approval, activate the option and publish the product.',
}
export const evidenceLabels = {
  classification: 'Egyptian product classification', authorization: 'Registration or authorization reference',
  labelReference: 'Exact Egyptian-market label evidence', warnings: 'Verified warnings', allowedClaims: 'Permitted claims',
  channelEvidence: 'Qiwam sales channel eligibility evidence', extraEvidence: 'Additional evidence',
}

export async function request<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const multipart = typeof FormData !== 'undefined' && body instanceof FormData
  const response = await fetch('/api/admin' + path, {
    method, signal,
    headers: { ...(!multipart ? { 'Content-Type': 'application/json' } : {}), 'x-requested-with': SITE.csrfValue },
    ...(body === undefined ? {} : { body: multipart ? body : JSON.stringify(body) }),
  })
  const result = await response.json()
  if (!response.ok) {
    const details = Array.isArray(result.error?.details) ? result.error.details : []
    const fieldIssues = parseFieldIssues(details)
    const detail = details.length ? details.map(String).join(', ') :
      (typeof result.error?.details === 'string' ? result.error.details : undefined)
    throw new AdminRequestError([result.error?.code ?? admin.failed, detail].filter(Boolean).join(' · '), fieldIssues)
  }
  return result as T
}

export function uploadAdminImage(file: File, progress: (ratio: number) => void): Promise<Image> {
  return new Promise((resolve, reject) => {
    const body = new FormData()
    body.append('file', file)
    const upload = new XMLHttpRequest()
    upload.open('POST', '/api/admin/media/upload')
    upload.setRequestHeader('x-requested-with', SITE.csrfValue)
    upload.responseType = 'json'
    upload.timeout = 90_000
    upload.upload.addEventListener('progress', event => {
      if (event.lengthComputable) progress(event.loaded / event.total)
    })
    upload.addEventListener('load', () => {
      const result = upload.response
      if (upload.status === 201 && result?.image) resolve(result.image)
      else reject(new Error(result?.error?.code ?? (upload.status === 413 ? 'MEDIA_FILE_TOO_LARGE' : 'MEDIA_UPLOAD_FAILED')))
    })
    const failed = () => reject(new Error('MEDIA_UPLOAD_FAILED'))
    upload.addEventListener('error', failed)
    upload.addEventListener('timeout', failed)
    upload.addEventListener('abort', failed)
    upload.send(body)
  })
}
