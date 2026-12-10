import { cookies } from 'next/headers'
import { PasswordRecovery } from '@/components/admin/password-recovery'

export default async function RecoveryPage({ searchParams }: { searchParams: Promise<{ lang?: string }> }) {
  const { lang } = await searchParams
  const language = lang ?? (await cookies()).get('qawam.admin.locale')?.value
  return <main className="admin-login">
    <PasswordRecovery locale={language === 'ar' ? 'ar' : 'en'} mode="forgot" />
  </main>
}
