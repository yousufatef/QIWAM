'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { useState, type FormEvent } from 'react'
import { admin, request } from './shared'
import { adminCopy, translateAdmin } from './copy'
import { Button } from '@/components/shared/button'
import { recoveryCopy } from './password-recovery'
import { useAdminPreferences } from './navigation'
import { StoreIcon } from '@/components/store/icons'

export function AdminLogin() {
  const router = useRouter()
  const { locale, setLocale } = useAdminPreferences()
  const copy = adminCopy[locale].login
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    const data = new FormData(event.currentTarget)
    try {
      await request('/login', 'POST', { email: data.get('email'), password: data.get('password') })
      router.replace('/admin')
    } catch (error) {
      const code = error instanceof Error ? error.message : ''
      setMessage(code === 'LOGIN_RATE_LIMIT' ? copy.rateLimit : code === 'INVALID_LOGIN' ? copy.invalid : translateAdmin(locale, admin.failed))
    } finally {
      setBusy(false)
    }
  }
  const next = locale === 'en' ? 'ar' : 'en'
  return <main className="admin-login" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <div className="admin-login-brand">
      <Image src={locale === 'ar' ? '/brand/Qiwam-Arabic-Dark.svg' : '/brand/Qiwam-English-Dark.svg'} alt={locale === 'ar' ? 'قوام' : 'Qiwam'} width={144} height={48} loading="eager" />
      <Button type="button" variant="secondary" className="admin-login-language" disabled={busy} onClick={() => { setLocale(next); setMessage('') }}>
        <StoreIcon name="globe" /><span lang={next}>{locale === 'en' ? 'العربية' : 'English'}</span>
      </Button>
    </div>
    <form onSubmit={signIn} className="panel stack" aria-busy={busy}>
      <h1>{copy.title}</h1>
      <label>{copy.email}<input name="email" type="email" autoComplete="username" required dir="ltr" /></label>
      <label>{copy.password}<input name="password" type="password" autoComplete="current-password" required dir="ltr" /></label>
      <Button type="submit" loading={busy}>{busy ? copy.signing : copy.submit}</Button>
      <Link href={'/admin/forgot-password?lang=' + locale}>{recoveryCopy[locale].forgot}</Link>
      {message && <p role="alert" className="error">{message}</p>}
    </form>
  </main>
}
