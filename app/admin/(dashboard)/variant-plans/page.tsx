import { SourcingAdmin } from '@/components/admin/sourcing'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { sourcingCatalog } from '@/server/modules/catalog/sourcing-service'

export default async function VariantPlans({ searchParams }: { searchParams: Promise<{ product?: string | string[] }> }) {
  const actor = await requireAdmin()
  const { product } = await searchParams
  const { items } = await sourcingCatalog()
  return <SourcingAdmin initial={items} role={actor.role} productFilter={typeof product === 'string' ? product : undefined} />
}
