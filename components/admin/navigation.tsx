'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createContext, useContext, useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Role } from '@/lib/catalog/types'
import { adminCopy, translateAdmin, type AdminLocale } from './copy'
import { admin as englishAdmin, request } from './shared'
import { Button } from '@/components/shared/button'
import { StoreIcon, type IconName } from '@/components/store/icons'
import { StoreActionFeedbackProvider } from '@/components/store/action-feedback'
import { OrderNotificationBadge, OrderNotificationsProvider, OrderNotificationToast } from './order-notifications'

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
function getLocale(fallback: AdminLocale): AdminLocale {
  try {
    const saved = localStorage.getItem('qawam.admin.locale')
    if (saved === 'ar' || saved === 'en') return saved
    const cookie = document.cookie.match(/(?:^|;\s*)qawam\.admin\.locale=(ar|en)(?:;|$)/)?.[1]
    if (cookie === 'ar' || cookie === 'en') return cookie
  } catch {}
  return fallback
}

export function AdminPreferencesProvider({ initialLocale = 'en', children }: { initialLocale?: AdminLocale; children: ReactNode }) {
  const locale = useSyncExternalStore(subscribeLocale, () => getLocale(initialLocale), () => initialLocale)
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
  return <AdminLocaleContext.Provider value={{ locale, setLocale }}>
    <StoreActionFeedbackProvider>{children}</StoreActionFeedbackProvider>
  </AdminLocaleContext.Provider>
}

export function useAdminLocale() { return useContext(AdminLocaleContext).locale }
export function AdminOrderNotifications({ actorId, children }: { actorId: string; children: ReactNode }) {
  const locale = useAdminLocale()
  return <OrderNotificationsProvider key={actorId} actorId={actorId}>
    {children}<OrderNotificationToast locale={locale} />
  </OrderNotificationsProvider>
}
export function useAdminCopy() { return adminCopy[useAdminLocale()] }
export function useAdminText() {
  const locale = useAdminLocale()
  return (value: string) => translateAdmin(locale, value)
}
export function useAdminLabels() {
  const locale = useAdminLocale()
  return Object.fromEntries(Object.entries(englishAdmin).map(([key, value]) => [key, translateAdmin(locale, value)])) as typeof englishAdmin
}

const catalogLinks = [
  ['products', 'shopping-bag'], ['inventory', 'compare'], ['verification', 'check'],
  ['departments', 'menu'], ['categories', 'filter'], ['brands', 'tag'], ['attributes', 'edit'],
] as const
const settingsLinks = [['delivery', 'swap'], ['promos', 'tag']] as const

export function AdminNavigation({ role, onNavigate }: { role: Role; onNavigate?: () => void }) {
  const pathname = usePathname()
  const locale = useAdminLocale()
  const copy = adminCopy[locale].shell
  const catalogGroup = useRef<HTMLDetailsElement>(null)
  const settingsGroup = useRef<HTMLDetailsElement>(null)
  const isActive = (key: string) => pathname === '/admin/' + key || pathname.startsWith('/admin/' + key + '/')

  useEffect(() => {
    const path = pathname.split('/')[2]
    if (catalogLinks.some(([key]) => key === path) && catalogGroup.current) catalogGroup.current.open = true
    if (settingsLinks.some(([key]) => key === path) && settingsGroup.current) settingsGroup.current.open = true
  }, [pathname])

  function item(key: keyof typeof copy, icon: IconName) {
    const active = key === 'overview' ? pathname === '/admin' : isActive(key)
    return <Link key={key} href={key === 'overview' ? '/admin' : '/admin/' + key}
      aria-current={active ? 'page' : undefined} onNavigate={onNavigate}>
      <StoreIcon name={icon} /><span>{copy[key]}</span>
      {key === 'orders' && <OrderNotificationBadge locale={locale} />}
    </Link>
  }

  return <nav aria-label={copy.navigation}>
    {item('overview', 'menu')}
    {item('orders', 'shopping-bag')}
    <details ref={catalogGroup} open className="admin-nav-group">
      <summary>{locale === 'ar' ? 'الكتالوج' : 'Catalog'}<StoreIcon name="chevron-down" /></summary>
      <div>{catalogLinks.filter(([key]) => key !== 'attributes' || role === 'owner').map(([key, icon]) => item(key, icon))}</div>
    </details>
    {role === 'owner' && <details ref={settingsGroup} open className="admin-nav-group">
      <summary>{locale === 'ar' ? 'إعدادات المتجر' : 'Store settings'}<StoreIcon name="chevron-down" /></summary>
      <div>{settingsLinks.map(([key, icon]) => item(key, icon))}</div>
    </details>}
  </nav>
}

export function AdminSidebar({ role, mobile = false, onNavigate }: {
  role: Role; mobile?: boolean; onNavigate?: () => void
}) {
  const locale = useAdminLocale()
  const copy = adminCopy[locale].shell
  return <aside className={mobile ? 'admin-sidebar admin-sidebar--mobile' : 'admin-sidebar admin-desktop-sidebar'}>
    <div className={mobile ? 'admin-sidebar-header admin-mobile-sidebar-header' : 'admin-sidebar-header'}>
      <Link className="admin-wordmark" href="/admin" aria-label={copy.overview} onNavigate={onNavigate}>
        <Image src={locale === 'ar' ? '/brand/Qiwam-Arabic-Light.svg' : '/brand/Qiwam-English-Light.svg'} alt="" width={144} height={48} />
      </Link>
      {mobile && <Button type="button" variant="secondary" className="admin-mobile-sidebar-close"
        aria-label={copy.closeNavigation} onClick={onNavigate}><StoreIcon name="close" /></Button>}
    </div>
    <div className="admin-sidebar-scroll"><AdminNavigation role={role} onNavigate={onNavigate} /></div>
    <AdminSession role={role} />
  </aside>
}

export function AdminMobileNavigation({ role }: { role: Role }) {
  const pathname = usePathname()
  const locale = useAdminLocale()
  const copy = adminCopy[locale].shell
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    else if (!open && element.open) element.close()
  }, [open])

  useEffect(() => {
    if (dialog.current?.open) dialog.current.close()
  }, [pathname])

  useEffect(() => {
    const header = dialog.current?.previousElementSibling
    if (!header) return
    const observer = new ResizeObserver(() => {
      if (!header.getClientRects().length && dialog.current?.open) dialog.current.close()
    })
    observer.observe(header)
    return () => observer.disconnect()
  }, [])

  return <>
    <header className="admin-mobile-navigation">
      <Button type="button" variant="secondary" className="admin-mobile-navigation-trigger"
        aria-label={copy.openNavigation} aria-haspopup="dialog" aria-expanded={open} aria-controls={id}
        onClick={() => setOpen(true)}>
        <StoreIcon name="menu" /><OrderNotificationBadge locale={locale} />
      </Button>
      <Link className="admin-mobile-wordmark" href="/admin" aria-label={copy.overview}>
        <Image src={locale === 'ar' ? '/brand/Qiwam-Arabic-Dark.svg' : '/brand/Qiwam-English-Dark.svg'} alt="" width={144} height={48} />
      </Link>
    </header>
    <dialog id={id} ref={dialog} className="admin-mobile-sidebar-dialog" aria-label={copy.navigation}
      onCancel={event => { event.preventDefault(); setOpen(false) }} onClose={() => setOpen(false)}
      onClick={event => { if (event.target === event.currentTarget) setOpen(false) }}>
      {open && <AdminSidebar role={role} mobile onNavigate={() => setOpen(false)} />}
    </dialog>
  </>
}

export function AdminSession({ role }: { role: Role }) {
  const router = useRouter()
  const pathname = usePathname()
  const { locale, setLocale } = useContext(AdminLocaleContext)
  const copy = adminCopy[locale].shell
  const id = useId()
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
      if (event.key === 'Escape' && accountMenu.current?.open) {
        event.preventDefault()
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
            <Button type="button" aria-pressed={locale === 'en'} onClick={() => chooseLocale('en')}>{copy.english}</Button>
            <Button type="button" aria-pressed={locale === 'ar'} onClick={() => chooseLocale('ar')}>{copy.arabic}</Button>
          </div>
        </details>
        <Link className="admin-account-option" href="/admin/profile" aria-current={pathname === '/admin/profile' ? 'page' : undefined} onClick={() => {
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
    <dialog className="admin-logout-dialog" ref={logoutDialog} aria-labelledby={`${id}-logout-title`} aria-describedby={`${id}-logout-description`}>
      <div className="admin-logout-heading">
        <h2 id={`${id}-logout-title`}>{copy.logoutTitle}</h2>
        <Button type="button" className="admin-logout-close" aria-label={copy.closeLogout}
          onClick={() => logoutDialog.current?.close()}>×</Button>
      </div>
      <p id={`${id}-logout-description`}>{copy.logoutDescription}</p>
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
