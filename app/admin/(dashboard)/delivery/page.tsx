import { notFound } from 'next/navigation'
import { governorates } from '@/config/delivery'
import { DeliveryForm } from '@/components/admin/commerce-settings'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { deliverySettings } from '@/server/modules/commerce/service'
import { cookies } from 'next/headers'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'

export default async function DeliveryPage() {
  const actor = await requireAdmin()
  if (actor.role !== 'owner') notFound()
  const areas = await deliverySettings(actor)
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].commerce
  return <div className="stack"><div className="admin-page-heading"><div><h1>{copy.deliveryTitle}</h1>
    <p>{copy.deliveryDescription}</p></div></div>
    {areas.map(zone => <DeliveryForm key={zone.code} zone={zone} name={governorates[zone.code]} />)}
  </div>
}
