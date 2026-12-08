import { and, eq, isNull, lte, or, sql } from 'drizzle-orm'
import type { Image } from '../../../lib/catalog/types'
import { database } from '../../db'
import { catalogMediaAssets, catalogProducts, catalogTaxonomy, catalogVariants } from '../../db/schema'
import { commerceOrderItems } from '../../db/commerce-schema'
import { CatalogError } from '../../shared/errors'
import type { Transaction } from '../catalog/lock'
import { lockCatalog } from '../catalog/lock'
import { deleteProductImage, isManagedPublicId, mediaAssetsEnabled } from './provider'

export function collectPublicIds(images: Image[]): string[] {
  return [...new Set(images.flatMap(image => image.publicId ? [image.publicId] : []))]
}

export async function attachManagedMedia(tx: Transaction, images: Image[]) {
  for (const image of images) {
    if (!image.publicId?.startsWith('qawam/products/')) continue
    if (!mediaAssetsEnabled()) throw new CatalogError(503, 'MEDIA_PROVIDER_UNAVAILABLE')
    if (!isManagedPublicId(image.publicId)) throw new CatalogError(422, 'MEDIA_ASSET_INVALID')
    const [asset] = await tx.select().from(catalogMediaAssets).where(eq(catalogMediaAssets.publicId, image.publicId))
    if (!asset || asset.url !== image.url || asset.state === 'delete_pending') {
      throw new CatalogError(422, 'MEDIA_ASSET_UNAVAILABLE')
    }
    await tx.update(catalogMediaAssets).set({ state: 'attached', availableAt: new Date(), lockedUntil: null, failureCode: null })
      .where(eq(catalogMediaAssets.publicId, image.publicId))
  }
}

export async function mediaIsReferenced(tx: Transaction, publicId: string, url: string): Promise<boolean> {
  const contains = JSON.stringify([{ publicId }])
  const [product] = await tx.select({ id: catalogProducts.id }).from(catalogProducts)
    .where(sql`${catalogProducts.payload}->'images' @> ${contains}::jsonb`).limit(1)
  if (product) return true
  const [variant] = await tx.select({ id: catalogVariants.id }).from(catalogVariants)
    .where(sql`${catalogVariants.payload}->'images' @> ${contains}::jsonb`).limit(1)
  if (variant) return true
  const [taxonomy] = await tx.select({ key: catalogTaxonomy.key }).from(catalogTaxonomy)
    .where(sql`${catalogTaxonomy.payload}->'image' @> ${JSON.stringify({ publicId })}::jsonb`).limit(1)
  if (taxonomy) return true
  const [snapshot] = await tx.select({ id: commerceOrderItems.id }).from(commerceOrderItems)
    .where(eq(commerceOrderItems.image, url)).limit(1)
  if (snapshot) return true
  return false
}

export async function markRemovedMediaForDeletion(tx: Transaction, removedPublicIds: string[]) {
  if (!mediaAssetsEnabled()) return
  for (const publicId of removedPublicIds) {
    if (!isManagedPublicId(publicId)) continue
    const [asset] = await tx.select().from(catalogMediaAssets).where(eq(catalogMediaAssets.publicId, publicId))
    if (!asset || await mediaIsReferenced(tx, publicId, asset.url)) continue
    await tx.update(catalogMediaAssets).set({ state: 'delete_pending', availableAt: new Date(), lockedUntil: null })
      .where(eq(catalogMediaAssets.publicId, publicId))
  }
}

export async function claimMediaCleanup(limit: number) {
  const now = new Date()
  const oldStaged = new Date(now.getTime() - 24 * 60 * 60 * 1000)
  const db = database()
  return db.transaction(async tx => {
    await lockCatalog(tx)
    const candidates = await tx.select().from(catalogMediaAssets).where(and(
      or(eq(catalogMediaAssets.state, 'delete_pending'), and(eq(catalogMediaAssets.state, 'staged'), lte(catalogMediaAssets.createdAt, oldStaged))),
      lte(catalogMediaAssets.availableAt, now),
      or(isNull(catalogMediaAssets.lockedUntil), lte(catalogMediaAssets.lockedUntil, now)),
    )).orderBy(catalogMediaAssets.createdAt).limit(limit).for('update', { skipLocked: true })
    const ready = []
    for (const asset of candidates) {
      if (await mediaIsReferenced(tx, asset.publicId, asset.url)) {
        await tx.update(catalogMediaAssets).set({ state: 'attached', lockedUntil: null, failureCode: null })
          .where(eq(catalogMediaAssets.publicId, asset.publicId))
      } else {
        await tx.update(catalogMediaAssets).set({ state: 'delete_pending', lockedUntil: new Date(now.getTime() + 5 * 60 * 1000), attempts: asset.attempts + 1 })
          .where(eq(catalogMediaAssets.publicId, asset.publicId))
        ready.push({ publicId: asset.publicId, attempts: asset.attempts + 1 })
      }
    }
    return ready
  })
}

export async function finishMediaDeletion(publicId: string) {
  await database().delete(catalogMediaAssets).where(eq(catalogMediaAssets.publicId, publicId))
}

export async function failMediaDeletion(publicId: string, attempts: number, failureCode: string) {
  const delayMs = Math.min(60 * 60 * 1000, 60_000 * (2 ** Math.min(attempts - 1, 6)))
  await database().update(catalogMediaAssets).set({
    state: 'delete_pending', lockedUntil: null, availableAt: new Date(Date.now() + delayMs), failureCode,
  }).where(eq(catalogMediaAssets.publicId, publicId))
}

export async function cleanupMediaAssets(limit = 10) {
  if (!mediaAssetsEnabled()) return { claimed: 0, deleted: 0, failed: 0 }
  const assets = await claimMediaCleanup(limit)
  let deleted = 0, failed = 0
  for (const asset of assets) {
    try {
      await deleteProductImage(asset.publicId)
      await finishMediaDeletion(asset.publicId)
      deleted++
    } catch {
      await failMediaDeletion(asset.publicId, asset.attempts, 'PROVIDER_DELETE_FAILED')
      failed++
    }
  }
  return { claimed: assets.length, deleted, failed }
}

