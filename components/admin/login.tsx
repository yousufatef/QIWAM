'use client'

import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { admin, request } from './shared'
import { adminCopy, type AdminLocale, translateAdmin } from './copy'
import { Button } from '@/components/shared/button'
import { recoveryCopy } from './password-recovery'

export function AdminLogin({ initialLocale = 'en' }: { initialLocale?: AdminLocale }) {
  const router = useRouter()
  const [locale, setLocale] = useState<AdminLocale>(initialLocale)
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
  return <div className="stack" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <div className="row"><h1>{copy.title}</h1><Button type="button" className="secondary admin-language" onClick={() => {
      const next = locale === 'en' ? 'ar' : 'en'
      setLocale(next)
      document.cookie = `qawam.admin.locale=${next}; Path=/admin; Max-Age=31536000; SameSite=Lax`
      try { localStorage.setItem('qawam.admin.locale', next) } catch {}
      document.documentElement.lang = next
      document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
    }}>{locale === 'en' ? 'العربية' : 'English'}</Button></div>
    <form onSubmit={signIn} className="panel stack">
      <label>{copy.email}<input name="email" type="email" autoComplete="username" required dir="ltr" /></label>
      <label>{copy.password}<input name="password" type="password" autoComplete="current-password" required dir="ltr" /></label>
      <Button type="submit" loading={busy}>{busy ? copy.signing : copy.submit}</Button>
      <Link href={'/admin/forgot-password?lang=' + locale}>{recoveryCopy[locale].forgot}</Link>
      <p role="status" className="error">{message}</p>
    </form>
    <Link href="/">{copy.back}</Link>
  </div>
}
