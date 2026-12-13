import type { PoolClient } from 'pg'
import {
  CatalogMaintenanceError,
  confirmCatalogAction,
  connectCatalogMaintenance,
  requireCatalogTables,
} from './catalog-maintenance.ts'

const tableNames = [
  'commerce_email_outbox',
  'commerce_order_events',
  'commerce_order_items',
  'commerce_orders',
  'catalog_verifications',
  'catalog_verification_history',
  'catalog_variants',
  'catalog_products',
  'catalog_slugs',
  'catalog_category_types',
  'catalog_category_attributes',
  'catalog_category_definitions',
  'catalog_departments',
  'catalog_brands',
  'catalog_attribute_definitions',
  'catalog_categories',
  'catalog_taxonomy',
]

const affectedOrders = `select distinct "orderId" from public.commerce_order_items`

async function counts(client: PoolClient) {
  const queries: Array<[string, string]> = [
    ['commerce_orders (affected)', `select count(*)::int as count from public.commerce_orders where id in (${affectedOrders})`],
    ['commerce_order_items (affected orders)', `select count(*)::int as count from public.commerce_order_items where "orderId" in (${affectedOrders})`],
    ['commerce_order_events (affected orders)', `select count(*)::int as count from public.commerce_order_events where "orderId" in (${affectedOrders})`],
    ['commerce_email_outbox (affected orders)', `select count(*)::int as count from public.commerce_email_outbox where order_id in (${affectedOrders})`],
    ['catalog_verifications', 'select count(*)::int as count from public.catalog_verifications'],
    ['catalog_verification_history', 'select count(*)::int as count from public.catalog_verification_history'],
    ['catalog_variants', 'select count(*)::int as count from public.catalog_variants'],
    ['catalog_products', 'select count(*)::int as count from public.catalog_products'],
    ['catalog_slugs', 'select count(*)::int as count from public.catalog_slugs'],
    ['catalog_category_types', 'select count(*)::int as count from public.catalog_category_types'],
    ['catalog_category_attributes', 'select count(*)::int as count from public.catalog_category_attributes'],
    ['catalog_category_definitions', 'select count(*)::int as count from public.catalog_category_definitions'],
    ['catalog_departments', 'select count(*)::int as count from public.catalog_departments'],
    ['catalog_brands', 'select count(*)::int as count from public.catalog_brands'],
    ['catalog_attribute_definitions', 'select count(*)::int as count from public.catalog_attribute_definitions'],
    ['catalog_categories', 'select count(*)::int as count from public.catalog_categories'],
    ['catalog_taxonomy', 'select count(*)::int as count from public.catalog_taxonomy'],
  ]
  const result: Array<[string, number]> = []
  for (const [table, query] of queries) {
    const { rows: [row] } = await client.query<{ count: number }>(query)
    result.push([table, row.count])
  }
  return result
}

function printCounts(rows: Array<[string, number]>) {
  console.log('Rows in cleanup scope:')
  for (const [table, count] of rows) console.log(`  ${table}: ${count}`)
  console.log('  catalog_media_assets: preserved (not directly related to product rows)')
  console.log('  users/auth/settings/delivery zones/promos/unaffected orders: preserved')
}

async function deleteCatalog(client: PoolClient) {
  await client.query(`create temporary table catalog_cleanup_orders on commit drop as ${affectedOrders}`)
  await client.query('delete from public.commerce_email_outbox where order_id in (select "orderId" from catalog_cleanup_orders)')
  await client.query('delete from public.commerce_order_events where "orderId" in (select "orderId" from catalog_cleanup_orders)')
  await client.query('delete from public.commerce_order_items where "orderId" in (select "orderId" from catalog_cleanup_orders)')
  await client.query('delete from public.commerce_orders where id in (select "orderId" from catalog_cleanup_orders)')

  await client.query('delete from public.catalog_verifications')
  await client.query('delete from public.catalog_verification_history')
  await client.query('delete from public.catalog_variants')
  await client.query('delete from public.catalog_products')

  await client.query('delete from public.catalog_slugs')
  await client.query('delete from public.catalog_category_types')
  await client.query('delete from public.catalog_category_attributes')
  await client.query('delete from public.catalog_category_definitions')
  await client.query('delete from public.catalog_departments')
  await client.query('delete from public.catalog_brands')
  await client.query('delete from public.catalog_attribute_definitions')
  await client.query('delete from public.catalog_categories')
  await client.query('delete from public.catalog_taxonomy')

  await client.query(`do $$
    declare next_id bigint;
    begin
      execute format('alter sequence %s restart with 1',
        pg_get_serial_sequence('public.commerce_order_items', 'id'));
      execute format('alter sequence %s restart with 1',
        pg_get_serial_sequence('public.catalog_verification_history', 'id'));
      select coalesce(max(id), 0) + 1 into next_id from public.commerce_order_events;
      execute format('alter sequence %s restart with %s',
        pg_get_serial_sequence('public.commerce_order_events', 'id'), next_id);
    end
  $$`)
}

async function verifyCleanup(client: PoolClient) {
  const remainingCatalogRows: string[] = []
  for (const table of tableNames.slice(4)) {
    const { rows: [row] } = await client.query<{ count: number }>(
      `select count(*)::int as count from public.${table}`,
    )
    if (row.count) remainingCatalogRows.push(`${table}=${row.count}`)
  }
  const { rows: remainingReferences } = await client.query<{ relation_name: string; count: number }>(`
    select 'commerce_order_items' as relation_name, count(*)::int as count
      from public.commerce_order_items
    union all
    select 'affected commerce_orders', count(*)::int
      from public.commerce_orders where id in (select "orderId" from catalog_cleanup_orders)
    union all
    select 'affected commerce_order_events', count(*)::int
      from public.commerce_order_events where "orderId" in (select "orderId" from catalog_cleanup_orders)
    union all
    select 'affected commerce_email_outbox', count(*)::int
      from public.commerce_email_outbox where order_id in (select "orderId" from catalog_cleanup_orders)
  `)
  const remainingOrderRows = remainingReferences.filter(row => row.count).map(row => `${row.relation_name}=${row.count}`)
  if (remainingCatalogRows.length || remainingOrderRows.length) {
    throw new CatalogMaintenanceError(
      'Cleanup verification failed; transaction will roll back. Remaining rows: ' +
      [...remainingCatalogRows, ...remainingOrderRows].join(', '),
    )
  }
}

async function main() {
  const args = process.argv.slice(2)
  if (args.some(arg => arg !== '--dry-run') || args.length > 1) {
    throw new CatalogMaintenanceError('Usage: npm run db:cleanup-catalog [-- --dry-run]')
  }

  const { pool, client, database } = await connectCatalogMaintenance()
  try {
    await requireCatalogTables(client, tableNames)
    if (args[0] === '--dry-run') {
      await client.query('begin isolation level repeatable read read only')
      try {
        printCounts(await counts(client))
        await client.query('rollback')
      } catch (error) {
        await client.query('rollback')
        throw error
      }
      return
    }

    await client.query('begin')
    try {
      await client.query('select pg_advisory_xact_lock(20261203, 1)')
      printCounts(await counts(client))
      if (!await confirmCatalogAction('DELETE PRODUCT CATALOG')) {
        await client.query('rollback')
        console.log('Confirmation did not match; no rows were changed.')
        return
      }
      await deleteCatalog(client)
      await verifyCleanup(client)
      await client.query('commit')
      console.log(`Product/catalog cleanup committed for database "${database}".`)
    } catch (error) {
      await client.query('rollback')
      throw error
    }
  } finally {
    client.release()
    await pool.end()
  }
}

main().catch((error: unknown) => {
  const code = error instanceof Error && 'code' in error && typeof error.code === 'string' && /^[A-Z0-9_]+$/.test(error.code)
    ? ' (' + error.code + ')' : ''
  console.error(error instanceof CatalogMaintenanceError ? error.message : 'Catalog cleanup failed' + code)
  process.exitCode = 1
})
