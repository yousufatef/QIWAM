import { boolean, index, integer, jsonb, pgTable, serial, text, timestamp, uuid } from 'drizzle-orm/pg-core'
import type { Copy, Product, TaxonomyKind, TaxonomyRecord, Variant, Verification } from '../../lib/catalog/types'

export const catalogBrands = pgTable('catalog_brands', {
  slug: text().primaryKey(),
  name: jsonb().$type<Copy>().notNull(),
  country: text(),
  description: jsonb().$type<Copy>(),
  logo: text(),
})

export const catalogCategories = pgTable('catalog_categories', {
  code: text().primaryKey(),
  optionalAttributes: jsonb().$type<string[]>().notNull(),
})

export const catalogTaxonomy = pgTable('catalog_taxonomy', {
  key: text().primaryKey(),
  kind: text().$type<TaxonomyKind>().notNull(),
  payload: jsonb().$type<TaxonomyRecord>().notNull(),
})

export const catalogProducts = pgTable('catalog_products', {
  id: uuid().primaryKey(),
  slug: text().notNull().unique(),
  category: text().notNull(),
  brand: text().references(() => catalogBrands.slug),
  payload: jsonb().$type<Omit<Product, 'id' | 'slug' | 'category' | 'brand' | 'variants'>>().notNull(),
  version: integer().default(1).notNull(),
})

export const catalogVariants = pgTable('catalog_variants', {
  id: uuid().primaryKey(),
  productId: uuid('product_id').notNull().references(() => catalogProducts.id),
  sku: text().notNull().unique(),
  payload: jsonb().$type<Omit<Variant, 'id' | 'sku'>>().notNull(),
})

export const catalogVerifications = pgTable('catalog_verifications', {
  variantId: uuid('variant_id').primaryKey().references(() => catalogVariants.id),
  record: jsonb().$type<Verification>().notNull(),
})

export const catalogVerificationHistory = pgTable('catalog_verification_history', {
  id: serial().primaryKey(),
  variantId: uuid('variant_id').notNull(),
  actorId: uuid('actor_id').notNull(),
  record: jsonb().$type<Verification>().notNull(),
  at: timestamp({ withTimezone: true }).defaultNow().notNull(),
})

export const adminUsers = pgTable('admin_users', {
  id: uuid().defaultRandom().primaryKey(),
  email: text().notNull().unique(),
  name: text().notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text().$type<'owner' | 'staff'>().notNull(),
  tokenVersion: integer('token_version').default(0).notNull(),
  active: boolean().default(true).notNull(),
})

export const catalogMediaAssets = pgTable('catalog_media_assets', {
  publicId: text('public_id').primaryKey(),
  url: text().notNull(),
  format: text().notNull(),
  bytes: integer().notNull(),
  state: text().$type<'staged' | 'attached' | 'delete_pending'>().notNull().default('staged'),
  attempts: integer().notNull().default(0),
  availableAt: timestamp('available_at', { withTimezone: true }).defaultNow().notNull(),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  failureCode: text('failure_code'),
  uploadedBy: uuid('uploaded_by').notNull().references(() => adminUsers.id),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, table => [index('catalog_media_cleanup_idx').on(table.state, table.availableAt)])

export const loginAttempts = pgTable('login_attempts', {
  id: serial().primaryKey(),
  email: text().notNull(),
  ip: text().notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const adminPasswordResets = pgTable('admin_password_resets', {
  userId: uuid('user_id').primaryKey().references(() => adminUsers.id, { onDelete: 'cascade' }),
  tokenHash: text('token_hash').notNull().unique(),
  tokenVersion: integer('token_version').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
})
