'use client'

export function PrintInvoice({ label }: { label: string }) {
  return <button type="button" className="secondary print-invoice-button" onClick={() => window.print()}>{label}</button>
}
