import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { IconAction } from '@/components/store/icons'
import { DeliveryForm } from '@/components/admin/commerce-settings'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'
import { governorates, type ZoneCode } from '@/config/delivery'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { deliverySettings } from '@/server/modules/commerce/service'

export default async function DeliveryZonePage({ params }: { params: Promise<{ code: string }> }) {
  const actor = await requireAdmin()
  if (actor.role !== 'owner') notFound()
  const { code } = await params
  if (!Object.hasOwn(governorates, code)) notFound()
  const areas = await deliverySettings(actor)
  const zone = areas.find(item => item.code === code)
  if (!zone) notFound()
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].commerce
  const routesCopy = adminCopy[locale].routes
  return <div className="stack admin-fullscreen">
    <IconAction icon="chevron-left" href="/admin/delivery" label={`${routesCopy.back} ${copy.deliveryTitle}`} text={copy.deliveryTitle}
      tooltip={false} variant="quiet" className="admin-back icon-action--previous" />
    <div className="admin-page-heading"><div><h1>{governorates[zone.code as ZoneCode][locale]}</h1></div></div>
    <DeliveryForm zone={zone} />
  </div>
}
