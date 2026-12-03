import { notFound } from 'next/navigation'
import { PromotionForm } from '@/components/admin/commerce-settings'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { promotionSettings } from '@/server/modules/commerce/service'

export default async function PromosPage() {
  const actor = await requireAdmin()
  if (actor.role !== 'owner') notFound()
  const promos = await promotionSettings(actor)
  return <div className="stack"><div className="admin-page-heading"><div><h1>Promotions</h1><p>Create codes or deactivate existing ones.</p></div></div>
    <PromotionForm />
    {promos.map(promo => <PromotionForm key={promo.code} promo={{ ...promo, expiresAt: promo.expiresAt?.toISOString() ?? null }} />)}
  </div>
}
