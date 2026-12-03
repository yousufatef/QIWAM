import Image from 'next/image'
import Link from 'next/link'
import { AdminLogin } from '@/components/admin/login'

export default function LoginPage() {
  return <main className="admin-login">
    <Link href="/" className="admin-wordmark" aria-label="Qawam">
      <Image src="/brand/Qiwam-English-Dark.svg" alt="" width={144} height={48} />
    </Link>
    <AdminLogin />
    <Link href="/">Back to storefront</Link>
  </main>
}
