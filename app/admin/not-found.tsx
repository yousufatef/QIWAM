import Link from 'next/link'
import { cookies } from 'next/headers'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'

export default async function AdminNotFound() {
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].error
  return <main className="admin-login stack">
    <section className="panel stack" role="status">
      <h1>{copy.notFoundTitle}</h1>
      <p>{copy.notFoundDescription}</p>
      <Link href="/admin">{copy.dashboardLink}</Link>
    </section>
  </main>
}
