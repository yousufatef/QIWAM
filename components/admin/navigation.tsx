'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { adminAreas } from '@/config/admin-areas'
import type { Role } from '@/lib/catalog/types'
import { admin, request } from './shared'

type AdminLocale = 'en' | 'ar'
const AdminLocaleContext = createContext<{ locale: AdminLocale; toggle: () => void }>({ locale: 'en', toggle: () => {} })
const shellCopy = {
  en: { navigation: 'Admin navigation', overview: 'Overview', orders: 'Orders', plans: 'Variant Plans', departments: 'Departments',
    categories: 'Categories', brands: 'Brands', products: 'Products', inventory: 'Inventory & pricing', attributes: 'Category attributes',
    verification: 'Health & Wellness verification', delivery: 'Delivery zones', promos: 'Promotions', owner: 'Owner', staff: 'Staff',
    store: 'View store', signOut: 'Sign out', signingOut: 'Signing out…', language: 'العربية', languageLabel: 'Switch Admin language to Arabic' },
  ar: { navigation: 'قائمة الإدارة', overview: 'نظرة عامة', orders: 'الطلبات', plans: 'خطط الأنواع', departments: 'الأقسام',
    categories: 'الفئات', brands: 'العلامات التجارية', products: 'المنتجات', inventory: 'المخزون والأسعار', attributes: 'سمات الفئات',
    verification: 'التحقق من الصحة والعافية', delivery: 'مناطق التوصيل', promos: 'العروض الترويجية', owner: 'المالك', staff: 'الموظف',
    store: 'عرض المتجر', signOut: 'تسجيل الخروج', signingOut: 'جارٍ تسجيل الخروج…', language: 'English', languageLabel: 'Switch Admin language to English' },
} as const

export function AdminPreferencesProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<AdminLocale>('en')
  useEffect(() => {
    try { if (localStorage.getItem('qawam.admin.locale') === 'ar') setLocale('ar') } catch {}
  }, [])
  function toggle() {
    const next = locale === 'en' ? 'ar' : 'en'
    setLocale(next)
    try { localStorage.setItem('qawam.admin.locale', next) } catch {}
  }
  return <AdminLocaleContext.Provider value={{ locale, toggle }}>{children}</AdminLocaleContext.Provider>
}

export function AdminNavigation({ role }: { role: Role }) {
  const pathname = usePathname()
  const { locale } = useContext(AdminLocaleContext)
  const copy = shellCopy[locale]
  return <nav aria-label={copy.navigation} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <Link href="/admin" aria-current={pathname === '/admin' ? 'page' : undefined}>{copy.overview}</Link>
    <Link href="/admin/orders" aria-current={pathname === '/admin/orders' || pathname.startsWith('/admin/orders/') ? 'page' : undefined}>{copy.orders}</Link>
    <Link href="/admin/variant-plans" aria-current={pathname === '/admin/variant-plans' ? 'page' : undefined}>{copy.plans}</Link>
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
  const copy = shellCopy[locale]
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  return <div className="admin-session" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <span className="admin-chip">{role === 'owner' ? copy.owner : copy.staff}</span>
    <button type="button" className="secondary admin-language" aria-label={copy.languageLabel} onClick={toggle}>{copy.language}</button>
    <Link href="/">{copy.store}</Link>
    <button type="button" className="secondary" disabled={busy} onClick={async () => {
      setBusy(true)
      try { await request('/logout', 'POST'); router.replace('/admin/login'); router.refresh() }
      catch { setMessage(admin.failed); setBusy(false) }
    }}>{busy ? copy.signingOut : copy.signOut}</button>
    {message && <span role="alert">{message}</span>}
  </div>
}
