'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/shared/button'
import type { AdminLocale } from './copy'
import { request } from './shared'

type Feed = { cursor: number; unreadCount: number; pending: number; recent: string[] }
const pollInterval = 10_000
const Notifications = createContext<{
  feed?: Feed; notice: boolean; muted: boolean; changeSound: (muted: boolean) => void; markRead: () => void
}>({ notice: false, muted: false, changeSound() {}, markRead() {} })

function stored(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

function remember(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* Keep preferences in memory when storage is unavailable. */ }
}

function parseCursor(value: string | null) {
  const cursor = Number(value)
  return Number.isInteger(cursor) && cursor > 0 && cursor <= 2147483647 ? cursor : 0
}

function chime(audio?: AudioContext) {
  if (audio?.state !== 'running') return
  const start = audio.currentTime
  const tone = audio.createOscillator()
  const volume = audio.createGain()
  tone.frequency.setValueAtTime(660, start)
  tone.frequency.setValueAtTime(880, start + .1)
  volume.gain.setValueAtTime(0, start)
  volume.gain.linearRampToValueAtTime(.12, start + .025)
  volume.gain.exponentialRampToValueAtTime(.001, start + .24)
  tone.connect(volume).connect(audio.destination)
  tone.start(start)
  tone.stop(start + .25)
}

export function OrderNotificationsProvider({ actorId, children }: { actorId: string; children: ReactNode }) {
  const router = useRouter()
  const [feed, setFeed] = useState<Feed>()
  const [notice, setNotice] = useState(false)
  const [muted, setMuted] = useState(false)
  const read = useRef(0)
  const alerted = useRef(0)
  const mutedRef = useRef(false)
  const audio = useRef<AudioContext>(undefined)
  const pollNow = useRef<() => void>(undefined)
  const storage = 'qawam.admin.orders.' + actorId
  const readKey = storage + '.read'
  const alertKey = storage + '.alert'
  const soundKey = storage + '.muted'

  const unlockSound = useCallback(() => {
    if ((stored(soundKey) ?? String(mutedRef.current)) === 'true') return
    try {
      audio.current ??= new AudioContext()
      if (audio.current.state !== 'running') void audio.current.resume().catch(() => {})
    } catch { /* Visual alerts are available with or without browser audio support. */ }
  }, [soundKey])

  useEffect(() => {
    let stopped = false
    let baseline: number | undefined
    let lastFeed: Feed | undefined
    let refreshTimer: number | undefined
    let noticeTimer: number | undefined
    let controller: AbortController | undefined

    async function poll() {
      if (stopped || document.hidden || controller) return
      window.clearTimeout(refreshTimer)
      const current = new AbortController()
      const deadline = window.setTimeout(() => current.abort(), pollInterval)
      controller = current
      read.current = Math.max(read.current, parseCursor(stored(readKey)))
      const readThrough = read.current
      try {
        const result = await request<Feed>('/orders/notifications?readThrough=' + readThrough, 'GET', undefined, current.signal)
        if (stopped || current.signal.aborted || document.hidden || readThrough !== read.current) return
        const preference = stored(soundKey)
        if (preference !== null) mutedRef.current = preference === 'true'
        setMuted(mutedRef.current)
        setFeed(result)
        if (lastFeed && (lastFeed.cursor !== result.cursor || lastFeed.pending !== result.pending) &&
          window.location.pathname === '/admin/orders') router.refresh()
        lastFeed = result
        const previous = baseline
        baseline = result.cursor
        if (previous === undefined || result.cursor <= previous || !result.unreadCount) return

        function announce() {
          if (stopped || current.signal.aborted || document.hidden) return
          const lastAlert = Math.max(alerted.current, parseCursor(stored(alertKey)), parseCursor(stored(readKey)), read.current)
          if (result.cursor <= lastAlert) return
          alerted.current = result.cursor
          remember(alertKey, String(result.cursor))
          setNotice(true)
          window.clearTimeout(noticeTimer)
          noticeTimer = window.setTimeout(() => setNotice(false), 7000)
          if ((stored(soundKey) ?? String(mutedRef.current)) !== 'true') chime(audio.current)
        }

        if (navigator.locks) await navigator.locks.request(alertKey, announce).catch(announce)
        else announce()
      } catch { /* Keep the last successful view while a poll is unavailable. */ }
      finally {
        window.clearTimeout(deadline)
        if (controller === current) {
          controller = undefined
          if (!stopped && !document.hidden) refreshTimer = window.setTimeout(poll, readThrough === read.current ? pollInterval : 0)
        }
      }
    }

    function visibility() {
      baseline = undefined
      controller?.abort()
      controller = undefined
      window.clearTimeout(refreshTimer)
      if (!document.hidden) void poll()
    }

    function sync(event: StorageEvent) {
      if (event.key === readKey) {
        read.current = Math.max(read.current, parseCursor(event.newValue))
        void poll()
      }
      if (event.key === soundKey) {
        mutedRef.current = event.newValue === 'true'
        setMuted(mutedRef.current)
      }
    }

    pollNow.current = () => { void poll() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('storage', sync)
    void poll()
    return () => {
      stopped = true
      controller?.abort()
      window.clearTimeout(refreshTimer)
      window.clearTimeout(noticeTimer)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('storage', sync)
    }
  }, [alertKey, readKey, router, soundKey])

  useEffect(() => {
    window.addEventListener('pointerdown', unlockSound)
    window.addEventListener('keydown', unlockSound)
    return () => {
      window.removeEventListener('pointerdown', unlockSound)
      window.removeEventListener('keydown', unlockSound)
      void audio.current?.close().catch(() => {})
      audio.current = undefined
    }
  }, [unlockSound])

  function changeSound(value: boolean) {
    mutedRef.current = value
    setMuted(value)
    remember(soundKey, String(value))
    if (!value) unlockSound()
  }

  function markRead() {
    if (!feed) return
    read.current = Math.max(read.current, feed.cursor, parseCursor(stored(readKey)))
    remember(readKey, String(read.current))
    setFeed({ ...feed, unreadCount: 0, recent: [] })
    setNotice(false)
    pollNow.current?.()
  }

  return <Notifications.Provider value={{ feed, notice, muted, changeSound, markRead }}>
    {children}
  </Notifications.Provider>
}

const labels = {
  en: { unread: 'Unread orders', pending: 'Pending orders', mark: 'Mark all as read', sound: 'Order notification sound', arrived: 'New orders received', orders: 'Orders' },
  ar: { unread: 'الطلبات غير المقروءة', pending: 'الطلبات قيد الانتظار', mark: 'وضع علامة مقروء على الكل', sound: 'صوت إشعارات الطلبات', arrived: 'وصلت طلبات جديدة', orders: 'الطلبات' },
}

export function OrderNotificationBadge({ locale }: { locale: AdminLocale }) {
  const { feed } = useContext(Notifications)
  if (!feed?.unreadCount) return null
  return <span className="admin-order-badge">
    <span className="visually-hidden">{labels[locale].unread} </span>{new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(feed.unreadCount)}
  </span>
}

export function OrderNotificationPanel({ locale }: { locale: AdminLocale }) {
  const { feed, muted, changeSound, markRead } = useContext(Notifications)
  const copy = labels[locale]
  const format = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG')
  return <section className="panel admin-order-notifications" aria-label={copy.orders}>
    {feed && <div className="admin-order-notification-counts">
      <Link href="/admin/orders?status=pending">{copy.pending} <strong>{format.format(feed.pending)}</strong></Link>
      <span>{copy.unread} <strong>{format.format(feed.unreadCount)}</strong></span>
    </div>}
    {!!feed?.recent.length && <ul aria-label={copy.unread}>
      {feed.recent.map(number => <li key={number}><Link href={'/admin/orders/' + number}><bdi>{number}</bdi></Link></li>)}
    </ul>}
    <div className="admin-order-notification-controls">
      <label><input type="checkbox" checked={!muted} onChange={event => changeSound(!event.currentTarget.checked)} />{copy.sound}</label>
      {!!feed?.unreadCount && <Button variant="secondary" type="button" onClick={markRead}>{copy.mark}</Button>}
    </div>
  </section>
}

export function OrderNotificationToast({ locale }: { locale: AdminLocale }) {
  const { notice } = useContext(Notifications)
  return <div className="admin-order-notification-toast" role="status" aria-atomic="true">
    {notice && <span className="panel">{labels[locale].arrived}</span>}
  </div>
}
