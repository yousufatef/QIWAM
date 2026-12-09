'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { adminAreas } from '@/config/admin-areas'
import type { Role } from '@/lib/catalog/types'
import { adminCopy, translateAdmin, type AdminLocale } from './copy'
import { admin as englishAdmin, request } from './shared'
import { Button } from '@/components/shared/button'
import { StoreIcon } from '@/components/store/icons'

const AdminLocaleContext = createContext<{ locale: AdminLocale; setLocale: (locale: AdminLocale) => void }>({ locale: 'en', setLocale: () => {} })
const localeEvent = 'qawam-admin-locale-change'
function subscribeLocale(callback: () => void) {
  window.addEventListener('storage', callback)
  window.addEventListener(localeEvent, callback)
  return () => {
    window.removeEventListener('storage', callback)
    window.removeEventListener(localeEvent, callback)
  }
}
function getLocale(): AdminLocale {
  try { return localStorage.getItem('qawam.admin.locale') === 'ar' ? 'ar' : 'en' } catch { return 'en' }
}

export function AdminPreferencesProvider({ initialLocale = 'en', children }: { initialLocale?: AdminLocale; children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, () => initialLocale)
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    try { document.cookie = `qawam.admin.locale=${locale}; Path=/admin; Max-Age=31536000; SameSite=Lax` } catch {}
  }, [locale])
  function setLocale(next: AdminLocale) {
    if (next === locale) return
    try { localStorage.setItem('qawam.admin.locale', next) } catch {}
    try { document.cookie = `qawam.admin.locale=${next}; Path=/admin; Max-Age=31536000; SameSite=Lax` } catch {}
    window.dispatchEvent(new Event(localeEvent))
  }
  return <AdminLocaleContext.Provider value={{ locale, setLocale }}>{children}</AdminLocaleContext.Provider>
}

export function useAdminLocale() { return useContext(AdminLocaleContext).locale }
export function useAdminCopy() { return adminCopy[useAdminLocale()] }
export function useAdminText() {
  const locale = useAdminLocale()
  return (value: string) => translateAdmin(locale, value)
}
export function useAdminLabels() {
  const locale = useAdminLocale()
  return Object.fromEntries(Object.entries(englishAdmin).map(([key, value]) => [key, translateAdmin(locale, value)])) as typeof englishAdmin
}

export function AdminNavigation({ role }: { role: Role }) {
  const pathname = usePathname()
  const { locale } = useContext(AdminLocaleContext)
  const copy = adminCopy[locale].shell
  return <nav aria-label={copy.navigation}>
    <Link href="/admin" aria-current={pathname === '/admin' ? 'page' : undefined}>{copy.overview}</Link>
    <Link href="/admin/orders" aria-current={pathname === '/admin/orders' || pathname.startsWith('/admin/orders/') ? 'page' : undefined}>{copy.orders}</Link>
    {Object.entries(adminAreas).filter(([key]) => key !== 'attributes' || role === 'owner').map(([key, [label]]) => {
      const href = '/admin/' + key
      const translated = copy[key as keyof typeof copy]
      return <Link key={key} href={href} aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>{typeof translated === 'string' ? translated : label}</Link>
    })}
    {role === 'owner' && <>
      <Link href="/admin/delivery" aria-current={pathname === '/admin/delivery' || pathname.startsWith('/admin/delivery/') ? 'page' : undefined}>{copy.delivery}</Link>
      <Link href="/admin/promos" aria-current={pathname === '/admin/promos' || pathname.startsWith('/admin/promos/') ? 'page' : undefined}>{copy.promos}</Link>
    </>}
  </nav>
}

export function AdminSession({ role }: { role: Role }) {
  const router = useRouter()
  const { locale, setLocale } = useContext(AdminLocaleContext)
  const copy = adminCopy[locale].shell
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const accountMenu = useRef<HTMLDetailsElement>(null)
  const languageMenu = useRef<HTMLDetailsElement>(null)
  const languageTrigger = useRef<HTMLElement | null>(null)
  const logoutDialog = useRef<HTMLDialogElement>(null)
  function chooseLocale(next: AdminLocale) {
    setLocale(next)
    if (languageMenu.current) languageMenu.current.open = false
    router.refresh()
  }
  async function signOut() {
    setBusy(true)
    setMessage('')
    try {
      await request('/logout', 'POST')
      logoutDialog.current?.close()
      router.replace('/admin/login')
      router.refresh()
    } catch {
      setMessage(copy.failed)
      setBusy(false)
    }
  }
  return <div className="admin-session">
    <details className="admin-account-menu" ref={accountMenu} onKeyDown={event => {
      if (event.key === 'Escape') {
        if (accountMenu.current) accountMenu.current.open = false
        accountMenu.current?.querySelector('summary')?.focus()
      }
    }}>
      <summary className="admin-account-trigger" aria-label={copy.accountMenu}>
        <StoreIcon name="account" />
        <span>{role === 'owner' ? copy.owner : copy.staff}</span>
        <span className="admin-account-chevron" aria-hidden="true">›</span>
      </summary>
      <div className="admin-account-options">
        <details className="admin-language-menu" ref={languageMenu} onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            if (languageMenu.current) languageMenu.current.open = false
            languageTrigger.current?.focus()
          }
        }}>
          <summary ref={languageTrigger} aria-label={copy.languageLabel}>
            <StoreIcon name="globe" /><span>{copy.languageTitle}</span><span className="admin-language-chevron" aria-hidden="true">›</span>
          </summary>
          <div className="admin-language-options">
            <button type="button" aria-pressed={locale === 'en'} onClick={() => chooseLocale('en')}>{copy.english}</button>
            <button type="button" aria-pressed={locale === 'ar'} onClick={() => chooseLocale('ar')}>{copy.arabic}</button>
          </div>
        </details>
        <Link className="admin-account-option" href="/admin/profile" onClick={() => {
          if (accountMenu.current) accountMenu.current.open = false
        }}>
          <StoreIcon name="account" /><span>{copy.profile}</span>
        </Link>
        <Button type="button" variant="secondary" className="admin-account-logout" disabled={busy}
          onClick={() => {
            if (accountMenu.current) accountMenu.current.open = false
            setMessage('')
            logoutDialog.current?.showModal()
          }}>
          <StoreIcon name="logout" /><span>{copy.signOut}</span>
        </Button>
      </div>
    </details>
    <dialog className="admin-logout-dialog" ref={logoutDialog} aria-labelledby="admin-logout-title" aria-describedby="admin-logout-description">
      <div className="admin-logout-heading">
        <h2 id="admin-logout-title">{copy.logoutTitle}</h2>
        <button type="button" className="admin-logout-close" aria-label={copy.closeLogout}
          onClick={() => logoutDialog.current?.close()}>×</button>
      </div>
      <p id="admin-logout-description">{copy.logoutDescription}</p>
      {message && <p className="admin-session-message" role="alert">{message}</p>}
      <div className="admin-logout-actions">
        <Button type="button" variant="secondary" disabled={busy} onClick={() => logoutDialog.current?.close()}>{copy.cancel}</Button>
        <Button type="button" className="admin-signout-confirm" loading={busy} onClick={() => { void signOut() }}>
          {busy ? copy.signingOut : copy.confirmSignOut}
        </Button>
      </div>
    </dialog>
  </div>
}
