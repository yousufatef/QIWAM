import Image from 'next/image'
import Link from 'next/link'
import { AdminLogin } from '@/components/admin/login'
import { cookies } from 'next/headers'
import type { AdminLocale } from '@/components/admin/copy'

export default async function LoginPage() {
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  return <main className="admin-login">
    <Link href="/" className="admin-wordmark" aria-label="Qawam">
      <Image src="/brand/Qiwam-English-Dark.svg" alt="" width={144} height={48} />
    </Link>
    <AdminLogin initialLocale={locale} />
  </main>
}
