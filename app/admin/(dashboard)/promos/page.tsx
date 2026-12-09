import { notFound } from 'next/navigation'
import { IconAction } from '@/components/store/icons'
import { PromotionList } from '@/components/admin/commerce-settings'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { promotionSettings } from '@/server/modules/commerce/service'
import { cookies } from 'next/headers'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'

export default async function PromosPage() {
  const actor = await requireAdmin()
  if (actor.role !== 'owner') notFound()
  const promos = await promotionSettings(actor)
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].commerce
  return <div className="stack">
    <div className="admin-page-heading">
      <div><h1>{copy.promotionsTitle}</h1><p>{copy.promotionsDescription}</p></div>
      <IconAction icon="add" label={copy.create} text={copy.create} tooltip={false} variant="primary" href="/admin/promos/create/new" />
    </div>
    <PromotionList promos={promos.map(promo => ({ ...promo, expiresAt: promo.expiresAt?.toISOString() ?? null }))} />
  </div>
}
