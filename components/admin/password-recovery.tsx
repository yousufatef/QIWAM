'use client'

import Link from 'next/link'
import { useRef, useState, useSyncExternalStore, type FormEvent } from 'react'
import { Button } from '@/components/shared/button'
import { adminCopy, type AdminLocale } from './copy'
import { request } from './shared'

export const recoveryCopy = {
  en: {
    forgot: 'Forgot password?', reset: 'Reset your password', send: 'Send reset link', save: 'Change password',
    sent: 'If an active account matches that email, a reset link will be sent.',
    changed: 'Password changed. Sign in with your new password.',
    unavailable: 'Password reset is currently unavailable. Contact your administrator.',
    invalid: 'This reset link is invalid, expired, or already used.',
    password: 'New password', confirm: 'Confirm new password',
    length: 'Use at least 12 characters and no more than 72 bytes.',
    mismatch: 'The passwords do not match.', failed: 'The request failed. Try again.',
    requestAgain: 'Request a new link', back: 'Back to sign-in',
  },
  ar: {
    forgot: 'هل نسيت كلمة المرور؟', reset: 'إعادة تعيين كلمة المرور', send: 'إرسال رابط إعادة التعيين', save: 'تغيير كلمة المرور',
    sent: 'إذا كان البريد الإلكتروني مرتبطًا بحساب نشط، فسيُرسل إليه رابط إعادة التعيين.',
    changed: 'تم تغيير كلمة المرور. سجّل الدخول بكلمة المرور الجديدة.',
    unavailable: 'إعادة تعيين كلمة المرور غير متاحة حاليًا. تواصل مع مسؤول النظام.',
    invalid: 'رابط إعادة التعيين غير صالح أو منتهي الصلاحية أو سبق استخدامه.',
    password: 'كلمة المرور الجديدة', confirm: 'تأكيد كلمة المرور الجديدة',
    length: 'استخدم 12 حرفًا على الأقل وبحد أقصى 72 بايت.',
    mismatch: 'كلمتا المرور غير متطابقتين.', failed: 'تعذر تنفيذ الطلب. حاول مرة أخرى.',
    requestAgain: 'طلب رابط جديد', back: 'العودة إلى تسجيل الدخول',
  },
}

function subscribeToHash(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}

export function PasswordRecovery({ locale, mode }: { locale: AdminLocale; mode: 'forgot' | 'reset' }) {
  const copy = recoveryCopy[locale]
  const reset = mode === 'reset'
  const token = useSyncExternalStore(subscribeToHash, () => window.location.hash.slice(1), () => undefined)
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const invalid = reset && token !== undefined && !/^[A-Za-z0-9_-]{43}$/.test(token)
  const suffix = '?lang=' + locale

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current || invalid || done) return
    const data = new FormData(event.currentTarget)
    const password = String(data.get('password') ?? '')
    if (reset && (new TextEncoder().encode(password).length > 72 || password !== data.get('confirm'))) {
      setError(password !== data.get('confirm') ? copy.mismatch : copy.length)
      return
    }
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await request(reset ? '/reset-password' : '/forgot-password', 'POST',
        reset ? { token, password } : { email: data.get('email'), locale })
      setDone(true)
      if (reset) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    } catch (failure) {
      const code = failure instanceof Error ? failure.message : ''
      setError(code === 'PASSWORD_RESET_INVALID' ? copy.invalid : code === 'PASSWORD_RESET_UNAVAILABLE' ? copy.unavailable : copy.failed)
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  return <div className="stack" lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <h1>{reset ? copy.reset : copy.forgot}</h1>
    <div className="panel stack">
      {done ? <p role="status">{reset ? copy.changed : copy.sent}</p> : invalid ?
        <p role="alert">{copy.invalid}</p> :
        <form className="stack" onSubmit={submit} aria-busy={busy}>
          {reset ? <>
            <label>{copy.password}<input name="password" type="password" autoComplete="new-password" dir="ltr"
              minLength={12} maxLength={72} required disabled={busy} aria-describedby="reset-password-rules" /></label>
            <small id="reset-password-rules">{copy.length}</small>
            <label>{copy.confirm}<input name="confirm" type="password" autoComplete="new-password" dir="ltr"
              minLength={12} maxLength={72} required disabled={busy} /></label>
          </> : <label>{adminCopy[locale].login.email}<input name="email" type="email" autoComplete="email" dir="ltr"
            maxLength={254} required disabled={busy} /></label>}
          <Button type="submit" loading={busy} disabled={reset && token === undefined}>{reset ? copy.save : copy.send}</Button>
          {error && <p className="error" role="alert">{error}</p>}
        </form>}
      {reset && !done && <Link href={'/admin/forgot-password' + suffix}>{copy.requestAgain}</Link>}
    </div>
    <Link href="/admin/login">{copy.back}</Link>
  </div>
}
