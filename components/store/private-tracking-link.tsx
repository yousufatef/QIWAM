'use client'

import { useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { Button } from '@/components/shared/button'
import { pathFor } from '@/lib/catalog/copy'
import type { Locale } from '@/lib/catalog/types'
import { privateTokenPattern } from '@/lib/commerce'
import { commerceCopy, commerceRequest } from './commerce-copy'

export function PrivateTrackingLink({ locale, number, lookupToken }: {
  locale: Locale; number: string; lookupToken: string
}) {
  const t = commerceCopy[locale]
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const reduced = useReducedMotion()

  async function generate() {
    if (busy || link) return
    setBusy(true)
    setMessage('')
    try {
      const url = new URL(pathFor(locale, '/track'), process.env.NEXT_PUBLIC_SITE_URL || window.location.origin)
      if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname))) throw new Error()
      const { token } = await commerceRequest<{ token: string }>('/orders/tracking-link', { number, lookupToken })
      if (!privateTokenPattern.test(token)) throw new Error()
      url.hash = token
      setLink(url.href)
      setMessage(t.ready)
    } catch { setMessage(t.linkFailed) }
    finally { setBusy(false) }
  }

  async function copy(fallback = false) {
    try {
      await navigator.clipboard.writeText(link)
      setMessage(fallback ? t.shareFallback : t.copied)
    } catch {
      field.current?.select()
      setMessage(t.manualCopy)
    }
  }

  async function share() {
    if (navigator.share) {
      try { await navigator.share({ url: link }); return }
      catch (error) { if (error instanceof Error && error.name === 'AbortError') return }
    }
    await copy(true)
  }

  return <section className="panel stack private-link" aria-labelledby="private-title">
    <h2 id="private-title">{t.privateTitle}</h2>
    <p>{t.privateHint}</p>
    <small>{t.privacy}</small>
    {link ? <motion.div className="stack" initial={reduced ? false : { opacity: 0 }} animate={{ opacity: 1 }}>
      <input ref={field} aria-label={t.privateTitle} readOnly dir="ltr" value={link} onFocus={event => event.target.select()} />
      <div className="private-actions">
        <Button onClick={() => void copy()}>{t.copyLink}</Button>
        <Button variant="secondary" onClick={() => void share()}>{t.shareLink}</Button>
        <a className="button secondary" referrerPolicy="no-referrer" href={link}>{t.openLink}</a>
      </div>
    </motion.div> : <Button loading={busy} onClick={generate}>{busy ? t.generating : message ? t.retryLink : t.createLink}</Button>}
    <span role="status">{message}</span>
  </section>
}
