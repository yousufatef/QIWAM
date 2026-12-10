// Leaves room for multipart boundaries under common serverless request limits.
export const maxProductImageBytes = 4 * 1024 * 1024
export const maxProductImages = 12
export const acceptedProductImageTypes = ['image/jpeg', 'image/png', 'image/webp'] as const
export const demoImagePath = (url: string) => /^\/demo\/(sports-supplements|skincare|hair-care|personal-care|health-wellness)\.webp$/.test(url)
