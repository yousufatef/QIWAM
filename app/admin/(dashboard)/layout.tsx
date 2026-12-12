import '@/styles/dashboard.css'
import type { ReactNode } from 'react'
import { AdminMobileNavigation, AdminOrderNotifications, AdminPreferencesProvider, AdminSidebar } from '@/components/admin/navigation'
import { requireAdmin } from '@/server/modules/auth/admin-page'
import { cookies } from 'next/headers'

export const dynamic = 'force-dynamic'

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const actor = await requireAdmin()
  const locale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = locale === 'ar' ? 'انتقل إلى المحتوى' : 'Skip to content'
  return <AdminPreferencesProvider initialLocale={locale}><AdminOrderNotifications actorId={actor.id}><div className="admin-shell">
    <a href="#admin-content" className="skip-link">{copy}</a>
    <AdminMobileNavigation role={actor.role} />
    <AdminSidebar role={actor.role} />
    <div className="admin-workspace">
      <main id="admin-content" tabIndex={-1}>{children}</main>
    </div>
  </div></AdminOrderNotifications></AdminPreferencesProvider>
}
