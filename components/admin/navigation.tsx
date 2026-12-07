'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { adminAreas } from '@/config/admin-areas'
import type { Role } from '@/lib/catalog/types'
import { adminCopy, translateAdmin, type AdminLocale } from './copy'
import { admin as englishAdmin, request } from './shared'
import { Button } from '@/components/shared/button'

const AdminLocaleContext = createContext<{ locale: AdminLocale; toggle: () => void }>({ locale: 'en', toggle: () => {} })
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
  function toggle() {
    const next = locale === 'en' ? 'ar' : 'en'
    try { localStorage.setItem('qawam.admin.locale', next) } catch {}
    try { document.cookie = `qawam.admin.locale=${next}; Path=/admin; Max-Age=31536000; SameSite=Lax` } catch {}
    window.dispatchEvent(new Event(localeEvent))
  }
  return <AdminLocaleContext.Provider value={{ locale, toggle }}>{children}</AdminLocaleContext.Provider>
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
      <Link href="/admin/delivery" aria-current={pathname === '/admin/delivery' ? 'page' : undefined}>{copy.delivery}</Link>
      <Link href="/admin/promos" aria-current={pathname === '/admin/promos' ? 'page' : undefined}>{copy.promos}</Link>
    </>}
  </nav>
}

export function AdminSession({ role }: { role: Role }) {
  const router = useRouter()
  const { locale, toggle } = useContext(AdminLocaleContext)
  const copy = adminCopy[locale].shell
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  return <div className="admin-session">
    <span className="admin-chip">{role === 'owner' ? copy.owner : copy.staff}</span>
    <button type="button" className="secondary admin-language" aria-label={copy.languageLabel} onClick={toggle}>{copy.language}</button>
    <Link href="/">{copy.store}</Link>
    <Button type="button" variant="secondary" loading={busy} onClick={async () => {
      setBusy(true)
      try { await request('/logout', 'POST'); router.replace('/admin/login'); router.refresh() }
      catch { setMessage(copy.failed); setBusy(false) }
    }}>{busy ? copy.signingOut : copy.signOut}</Button>
    {message && <span role="alert">{message}</span>}
  </div>
}
