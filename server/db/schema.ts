import { sql } from 'drizzle-orm'
import { boolean, check, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { AttributeKind, CategoryPolicy, Copy, Image, Product, TaxonomyKind, TaxonomyRecord, Variant, Verification } from '../../lib/catalog/types'

export const catalogBrands = pgTable('catalog_brands', {
  slug: text().primaryKey(),
  name: jsonb().$type<Copy>().notNull(),
  country: text(),
  description: jsonb().$type<Copy>(),
  logo: text(),
  logoImage: jsonb().$type<Image>(),
  active: boolean().default(true).notNull(),
})

export const catalogDepartments = pgTable('catalog_departments', {
  code: text().primaryKey(),
  label: jsonb().$type<Copy>().notNull(),
  intro: jsonb().$type<Copy>(),
  image: jsonb().$type<Image>(),
  sortOrder: integer().notNull().default(0),
  active: boolean().notNull().default(true),
})

export const catalogCategoryDefinitions = pgTable('catalog_category_definitions', {
  code: text().primaryKey(),
  department: text().notNull().references(() => catalogDepartments.code),
  label: jsonb().$type<Copy>().notNull(),
  intro: jsonb().$type<Copy>(),
  image: jsonb().$type<Image>(),
  sortOrder: integer().notNull().default(0),
  active: boolean().notNull().default(true),
  policy: jsonb().$type<CategoryPolicy>().notNull(),
}, table => [index('catalog_category_department_idx').on(table.department)])

export const catalogSlugs = pgTable('catalog_slugs', {
  kind: text().$type<TaxonomyKind | 'brand'>().notNull(),
  slug: text().notNull(),
  department: text().references(() => catalogDepartments.code, { onDelete: 'cascade' }),
  category: text().references(() => catalogCategoryDefinitions.code, { onDelete: 'cascade' }),
  brand: text().references(() => catalogBrands.slug, { onDelete: 'cascade' }),
  canonical: boolean().notNull().default(true),
}, table => [
  primaryKey({ columns: [table.kind, table.slug] }),
  check('catalog_slug_owner', sql`num_nonnulls(${table.department}, ${table.category}, ${table.brand}) = 1 and
    ((${table.kind} = 'department' and ${table.department} is not null) or
     (${table.kind} = 'category' and ${table.category} is not null) or
     (${table.kind} = 'brand' and ${table.brand} is not null))`),
  uniqueIndex('catalog_department_slug_canonical').on(table.department).where(sql`${table.canonical}`),
  uniqueIndex('catalog_category_slug_canonical').on(table.category).where(sql`${table.canonical}`),
  uniqueIndex('catalog_brand_slug_canonical').on(table.brand).where(sql`${table.canonical}`),
])

export const catalogCategoryTypes = pgTable('catalog_category_types', {
  category: text().notNull().references(() => catalogCategoryDefinitions.code, { onDelete: 'cascade' }),
  code: text().notNull(),
  label: jsonb().$type<Copy>().notNull(),
}, table => [primaryKey({ columns: [table.category, table.code] })])

export const catalogAttributeDefinitions = pgTable('catalog_attribute_definitions', {
  code: text().primaryKey(),
  label: jsonb().$type<Copy>().notNull(),
  kind: text().$type<AttributeKind>().notNull(),
  choices: jsonb().$type<Record<string, Copy>>(),
  unit: text(),
})

export const catalogCategoryAttributes = pgTable('catalog_category_attributes', {
  category: text().notNull().references(() => catalogCategoryDefinitions.code, { onDelete: 'cascade' }),
  attribute: text().notNull().references(() => catalogAttributeDefinitions.code),
  scope: text().$type<'product' | 'variant'>().notNull(),
  required: boolean().notNull(),
  sortOrder: integer().notNull(),
}, table => [
  primaryKey({ columns: [table.category, table.attribute, table.scope] }),
  index('catalog_category_attribute_idx').on(table.attribute),
  check('catalog_attribute_scope', sql`${table.scope} in ('product', 'variant')`),
])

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
  category: text().notNull().references(() => catalogCategoryDefinitions.code),
  brand: text().references(() => catalogBrands.slug),
  payload: jsonb().$type<Omit<Product, 'id' | 'slug' | 'category' | 'brand' | 'variants'>>().notNull(),
  version: integer().default(1).notNull(),
}, table => [index('catalog_products_category_idx').on(table.category)])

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
