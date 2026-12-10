import { statusLabels, type Status } from '@/lib/commerce'
import type { AdminLocale } from './copy'

export function OrderStatus({ status, locale }: { status: Status; locale: AdminLocale }) {
  return <span className={'admin-chip admin-order-status status-' + status}>{statusLabels[status][locale]}</span>
}
