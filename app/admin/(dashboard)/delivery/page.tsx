import { notFound } from 'next/navigation'
import { governorates } from '@/config/delivery'
import { DeliveryForm } from '@/components/admin/commerce-settings'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { deliverySettings } from '@/server/modules/commerce/service'

export default async function DeliveryPage() {
  const actor = await requireAdmin()
  if (actor.role !== 'owner') notFound()
  const areas = await deliverySettings(actor)
  return <div className="stack"><div className="admin-page-heading"><div><h1>Delivery zones</h1>
    <p>Set the approved shipping fee and delivery window before enabling a governorate.</p></div></div>
    {areas.map(zone => <DeliveryForm key={zone.code} zone={zone} name={governorates[zone.code].en} />)}
  </div>
}
