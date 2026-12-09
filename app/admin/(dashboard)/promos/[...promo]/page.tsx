import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { IconAction } from '@/components/store/icons'
import { PromotionForm } from '@/components/admin/commerce-settings'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { promotionSettings } from '@/server/modules/commerce/service'

export default async function PromoEditorPage({ params }: { params: Promise<{ promo: string[] }> }) {
  const actor = await requireAdmin()
  if (actor.role !== 'owner') notFound()
  const segments = (await params).promo
  const isNew = segments.length === 2 && segments[0] === 'create' && segments[1] === 'new'
  const isEdit = segments.length === 1 && Boolean(segments[0])
  if (!isNew && !isEdit) notFound()
  const promos = isEdit ? await promotionSettings(actor) : []
  const promo = isEdit ? promos.find(item => item.code === segments[0]) : undefined
  if (isEdit && !promo) notFound()
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].commerce
  const routesCopy = adminCopy[locale].routes
  return <div className="stack admin-fullscreen">
    <IconAction icon="chevron-left" href="/admin/promos" label={`${routesCopy.back} ${copy.promotionsTitle}`} text={copy.promotionsTitle}
      tooltip={false} variant="quiet" className="admin-back icon-action--previous" />
    <div className="admin-page-heading">
      <div>
        <h1>{isNew ? copy.createPromotion : promo!.code}</h1>
        {promo && <p>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(promo.usedCount)} {copy.used}</p>}
      </div>
    </div>
    <PromotionForm key={promo?.code ?? 'new'} promo={promo ? { ...promo, expiresAt: promo.expiresAt?.toISOString() ?? null } : undefined} />
  </div>
}
