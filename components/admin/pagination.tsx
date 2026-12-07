'use client'

import { Button } from '@/components/shared/button'
import { useAdminLocale } from './navigation'

export function Pagination({ page, pageCount, previous, next, label, onPageChange }: {
  page: number; pageCount: number; previous: string; next: string; label: string;
  onPageChange: (page: number) => void;
}) {
  const locale = useAdminLocale()
  const format = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  if (pageCount < 2) return null
  return <nav className="admin-pagination" aria-label={label}>
    <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>{previous}</Button>
    <span aria-live="polite">{format.format(page)} / {format.format(pageCount)}</span>
    <Button variant="secondary" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>{next}</Button>
  </nav>
}
