'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import type { AdminLocale } from './copy'
import { request } from './shared'

type Feed = { cursor: number; pending: number }
const pollInterval = 10_000
const Notifications = createContext<Feed | undefined>(undefined)

export function OrderNotificationsProvider({ children }: { actorId: string; children: ReactNode }) {
  const router = useRouter()
  const [feed, setFeed] = useState<Feed>()

  useEffect(() => {
    let stopped = false
    let timer: number | undefined
    let controller: AbortController | undefined
    let previous: Feed | undefined

    async function poll() {
      if (stopped || document.hidden || controller) return
      const current = new AbortController()
      controller = current
      try {
        const result = await request<Feed>('/orders/notifications?readThrough=0', 'GET', undefined, current.signal)
        if (stopped || current.signal.aborted || document.hidden) return
        setFeed(result)
        if (previous && (previous.cursor !== result.cursor || previous.pending !== result.pending) && window.location.pathname === '/admin/orders') router.refresh()
        previous = result
      } catch { /* Keep the last successful count while polling is unavailable. */ }
      finally {
        if (controller === current) {
          controller = undefined
          if (!stopped && !document.hidden) timer = window.setTimeout(poll, pollInterval)
        }
      }
    }

    function visibility() {
      controller?.abort()
      controller = undefined
      window.clearTimeout(timer)
      if (!document.hidden) void poll()
    }

    document.addEventListener('visibilitychange', visibility)
    void poll()
    return () => {
      stopped = true
      controller?.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [router])

  return <Notifications.Provider value={feed}>{children}</Notifications.Provider>
}

const labels = {
  en: { pending: 'Pending orders' },
  ar: { pending: 'الطلبات قيد الانتظار' },
}

export function OrderNotificationBadge({ locale }: { locale: AdminLocale }) {
  const feed = useContext(Notifications)
  if (!feed?.pending) return null
  return <span className="admin-order-badge" aria-label={`${labels[locale].pending}: ${feed.pending}`}>
    {new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(feed.pending)}
  </span>
}
