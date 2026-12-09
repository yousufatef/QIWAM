'use client'

import { Button } from '@/components/shared/button'

export function PrintInvoice({ label }: { label: string }) {
  return <Button type="button" className="secondary print-invoice-button" onClick={() => window.print()}>{label}</Button>
}
