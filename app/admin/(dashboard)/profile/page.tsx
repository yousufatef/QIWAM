import Link from 'next/link'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import { adminCopy, type AdminLocale } from '@/components/admin/copy'
import { adminProfile } from '@/server/modules/auth/service'
import { requireAdmin } from '@/server/modules/auth/admin-page'

export default async function AdminProfilePage() {
  const actor = await requireAdmin()
  const profile = await adminProfile(actor.id)
  if (!profile) notFound()

  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  const copy = adminCopy[locale].profilePage
  const role = profile.role === 'owner' ? adminCopy[locale].shell.owner : adminCopy[locale].shell.staff

  return <div className="stack">
    <header className="admin-page-heading"><div><h1>{copy.title}</h1><p>{copy.description}</p></div></header>
    <section className="panel stack admin-profile-card" aria-label={copy.title}>
      <dl>
        <div><dt>{copy.name}</dt><dd>{profile.name}</dd></div>
        <div><dt>{copy.email}</dt><dd><bdi dir="ltr">{profile.email}</bdi></dd></div>
        <div><dt>{copy.role}</dt><dd><span className="admin-chip">{role}</span></dd></div>
      </dl>
      <Link className="button secondary" href="/">{copy.store}</Link>
    </section>
  </div>
}
