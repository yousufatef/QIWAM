import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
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
    <PromotionForm heading={{
      title: promo?.code ?? copy.createPromotion,
      description: promo ? new Intl.NumberFormat(locale).format(promo.usedCount) + ' ' + copy.used : undefined,
      backHref: '/admin/promos',
      backLabel: routesCopy.back + ' ' + copy.promotionsTitle,
      cancelLabel: adminCopy[locale].shell.cancel,
    }} key={promo?.code ?? 'new'} promo={promo ? { ...promo, expiresAt: promo.expiresAt?.toISOString() ?? null } : undefined} />
  </div>
}
