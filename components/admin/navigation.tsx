'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { adminAreas } from '@/config/admin-areas'
import type { Role } from '@/lib/catalog/types'
import { admin, request } from './shared'

export function AdminNavigation({ role }: { role: Role }) {
  const pathname = usePathname()
  return <nav aria-label="Admin navigation">
    <Link href="/admin" aria-current={pathname === '/admin' ? 'page' : undefined}>Overview</Link>
    <Link href="/admin/orders" aria-current={pathname === '/admin/orders' || pathname.startsWith('/admin/orders/') ? 'page' : undefined}>Orders</Link>
    <Link href="/admin/variant-plans" aria-current={pathname === '/admin/variant-plans' ? 'page' : undefined}>Variant Plans</Link>
    {Object.entries(adminAreas).filter(([key]) => key !== 'attributes' || role === 'owner').map(([key, [label]]) => {
      const href = '/admin/' + key
      return <Link key={key} href={href} aria-current={pathname === href || pathname.startsWith(href + '/') ? 'page' : undefined}>{label}</Link>
    })}
    {role === 'owner' && <>
      <Link href="/admin/delivery" aria-current={pathname === '/admin/delivery' ? 'page' : undefined}>Delivery zones</Link>
      <Link href="/admin/promos" aria-current={pathname === '/admin/promos' ? 'page' : undefined}>Promotions</Link>
    </>}
  </nav>
}

export function AdminSession({ role }: { role: Role }) {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  return <div className="admin-session">
    <span className="admin-chip">{role === 'owner' ? 'Owner' : 'Staff'}</span>
    <Link href="/">View store</Link>
    <button type="button" className="secondary" disabled={busy} onClick={async () => {
      setBusy(true)
      try { await request('/logout', 'POST'); router.replace('/admin/login'); router.refresh() }
      catch { setMessage(admin.failed); setBusy(false) }
    }}>{busy ? 'Signing out…' : admin.signOut}</button>
    {message && <span role="alert">{message}</span>}
  </div>
}
