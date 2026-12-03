import type { ReactNode } from 'react'
import '@/styles/globals.scss'

export const metadata = { robots: { index: false, follow: false } }

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body className="admin-body">{children}</body></html>
}
