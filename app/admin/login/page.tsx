import { AdminLogin } from '@/components/admin/login'
import { AdminPreferencesProvider } from '@/components/admin/navigation'
import { cookies } from 'next/headers'
import type { AdminLocale } from '@/components/admin/copy'

export default async function LoginPage() {
  const locale: AdminLocale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  return <AdminPreferencesProvider initialLocale={locale}><AdminLogin /></AdminPreferencesProvider>
}
