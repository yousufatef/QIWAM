import { Readable } from 'node:stream'
import { randomUUID } from 'node:crypto'
import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary'
import { maxProductImageBytes } from '../../../lib/media/constants'
import { CatalogError } from '../../shared/errors'

export const maxImageBytes = maxProductImageBytes
export const mediaAssetsEnabled = () => process.env.MEDIA_ASSETS_ENABLED === 'true'
export type ImageFormat = 'jpg' | 'png' | 'webp'
export type UploadedMedia = { publicId: string; url: string; format: ImageFormat; bytes: number }

export function detectImageFormat(bytes: Uint8Array): ImageFormat | undefined {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg'
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
      bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'png'
  if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'webp'
}

const allowedMime: Record<ImageFormat, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

function hasValidEnvelope(bytes: Uint8Array, format: ImageFormat): boolean {
  if (format === 'jpg') return bytes.length >= 4 && bytes.at(-2) === 0xff && bytes.at(-1) === 0xd9
  if (format === 'png') return bytes.length >= 45 && String.fromCharCode(...bytes.slice(-8, -4)) === 'IEND'
  if (format === 'webp') {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    return bytes.length >= 20 && view.getUint32(4, true) === bytes.length - 8
  }
  return false
}

export function validateImageUpload(bytes: Uint8Array, mimeType: string): ImageFormat {
  if (bytes.length > maxImageBytes) throw new CatalogError(413, 'MEDIA_FILE_TOO_LARGE')
  const format = detectImageFormat(bytes)
  if (!format || mimeType !== allowedMime[format] || !hasValidEnvelope(bytes, format)) throw new CatalogError(415, 'MEDIA_INVALID_IMAGE')
  return format
}

function configuredCloudinary() {
  const cloudinaryUrl = process.env.CLOUDINARY_URL
  if (!cloudinaryUrl) throw new CatalogError(503, 'MEDIA_PROVIDER_UNAVAILABLE')
  try {
    const parsed = new URL(cloudinaryUrl)
    if (parsed.protocol !== 'cloudinary:' || !parsed.hostname || !parsed.username || !parsed.password) {
      throw new Error('Invalid Cloudinary URL')
    }
    cloudinary.config({
      cloud_name: parsed.hostname,
      api_key: decodeURIComponent(parsed.username),
      api_secret: decodeURIComponent(parsed.password),
      secure: true,
    })
  } catch {
    throw new CatalogError(503, 'MEDIA_PROVIDER_UNAVAILABLE')
  }
}

export function prepareProductImage(): Pick<UploadedMedia, 'publicId' | 'url'> {
  if (!mediaAssetsEnabled()) throw new CatalogError(503, 'MEDIA_PROVIDER_UNAVAILABLE')
  configuredCloudinary()
  const publicId = `qawam/products/${randomUUID()}`
  const url = cloudinary.url(publicId, {
    secure: true,
    transformation: [
      { width: 1600, height: 1600, crop: 'limit' },
      { quality: 'auto', fetch_format: 'auto' },
    ],
  })
  return { publicId, url }
}

export async function uploadProductImage(bytes: Uint8Array, publicId: string): Promise<number> {
  configuredCloudinary()
  try {
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({
        public_id: publicId,
        overwrite: false,
        unique_filename: false,
        resource_type: 'image',
        allowed_formats: ['jpg', 'png', 'webp'],
      }, (error, response) => {
        if (error) reject(error)
        else if (!response) reject(new Error('Cloudinary returned no upload result'))
        else resolve(response)
      })
      stream.on('error', reject)
      Readable.from([Buffer.from(bytes)]).pipe(stream)
    })
    return result.bytes
  } catch (error) {
    const code = error instanceof Error ? error.name : 'ProviderError'
    console.error('Cloudinary upload failed', code)
    throw new CatalogError(502, 'MEDIA_UPLOAD_FAILED')
  }
}

export async function deleteProductImage(publicId: string): Promise<void> {
  if (!mediaAssetsEnabled()) throw new CatalogError(503, 'MEDIA_PROVIDER_UNAVAILABLE')
  configuredCloudinary()
  try {
    const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image', invalidate: true })
    if (result.result !== 'ok' && result.result !== 'not found') throw new Error('Cloudinary deletion was not confirmed')
  } catch (error) {
    const code = error instanceof Error ? error.name : 'ProviderError'
    console.error('Cloudinary deletion failed', code)
    throw new CatalogError(502, 'MEDIA_DELETE_FAILED')
  }
}

export function isManagedPublicId(publicId: string): boolean {
  return /^qawam\/products\/[0-9a-f-]{36}$/.test(publicId)
}
