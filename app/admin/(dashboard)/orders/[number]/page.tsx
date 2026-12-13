import { notFound } from 'next/navigation'
import { cookies } from 'next/headers'
import { AdminOrderDetail } from '@/components/admin/order-detail'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { orderNumber } from '@/server/modules/commerce/schemas'

export default async function OrderPage({ params }: { params: Promise<{ number: string }> }) {
  await requireAdmin()
  const { number } = await params
  if (!orderNumber.test(number)) notFound()
  const locale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  return <div className="admin-fullscreen"><AdminOrderDetail number={number} locale={locale} /></div>
}
