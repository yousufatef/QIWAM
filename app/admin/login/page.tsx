import Link from 'next/link'
import { AdminLogin } from '@/components/admin/login'

export default function LoginPage() {
  return <main className="admin-login">
    <Link href="/" className="admin-wordmark"><span lang="ar">قوام</span> Qawam</Link>
    <AdminLogin />
    <Link href="/">Back to storefront</Link>
  </main>
}
