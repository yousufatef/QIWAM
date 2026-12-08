import Image from 'next/image'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { AdminNavigation, AdminPreferencesProvider, AdminSession } from '@/components/admin/navigation'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { cookies } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const actor = await requireAdmin()
  const locale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = locale === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'
  return <AdminPreferencesProvider initialLocale={locale}><div className="admin-shell">
    <a href="#admin-content" className="skip-link">{copy}</a>
    <aside className="admin-sidebar">
      <div className="admin-sidebar-header">
        <Link className="admin-wordmark" href="/admin" aria-label="Qawam Admin">
          <Image src="/brand/Qiwam-English-Light.svg" alt="" width={144} height={48} />
        </Link>
      </div>
      <div className="admin-sidebar-scroll"><AdminNavigation role={actor.role} /></div>
      <AdminSession role={actor.role} />
    </aside>
    <div className="admin-workspace">
      <main id="admin-content" tabIndex={-1}>{children}</main>
    </div>
  </div></AdminPreferencesProvider>
}
