import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { AdminNavigation, AdminPreferencesProvider, AdminSession } from '@/components/admin/navigation'
import { requireAdmin } from '@/server/modules/auth/admin-page'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const actor = await requireAdmin()
  return <AdminPreferencesProvider><div className="admin-shell">
    <a href="#admin-content" className="skip-link">Skip to content</a>
    <aside className="admin-sidebar">
      <Link className="admin-wordmark" href="/admin" aria-label="Qawam Admin">
        <Image src="/brand/Qiwam-English-Light.svg" alt="" width={144} height={48} />
      </Link>
      <AdminNavigation role={actor.role} />
    </aside>
    <div className="admin-workspace">
      <header className="admin-top"><AdminSession role={actor.role} /></header>
      <main id="admin-content" tabIndex={-1}>{children}</main>
    </div>
  </div></AdminPreferencesProvider>
}
