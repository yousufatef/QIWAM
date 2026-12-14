'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SITE } from '@/config/site'
import { money, pathFor, ui } from '@/lib/catalog/copy'
import { inStock, localized, sale } from '@/lib/catalog/rules'
import type { Locale, PublicProduct, Variant } from '@/lib/catalog/types'
import { readWishlist, toggleWishlist } from '@/lib/catalog/wishlist'
import { Button } from '@/components/shared/button'
import { IconAction } from './icons'
import { ImagePlaceholder, StoreImage } from './store-image'
import { StoreNotice, useStoreActionToast, useTransientSuccess } from './action-feedback'
import { WishlistSkeleton } from './loading-state'
import { EmptyState } from './empty-state'
import { Spinner } from '@/components/shared/spinner'
import { closeAnimatedDialog, showAnimatedDialog } from '@/components/shared/motion-dialog'

const key = SITE.storageKey + ':wishlist'
const changed = key + ':change'
const empty = '[]'
let temporary: string | undefined
type ListedProduct = { product: PublicProduct; variant: Variant }
const copy = {
  en: {
    title: 'Wishlist', add: 'Save to wishlist', remove: 'Remove from wishlist', added: 'Added to your wishlist.',
    updateError: 'Could not update your wishlist. Try again.', close: 'Close wishlist',
    empty: 'Your wishlist is empty.', emptyHint: 'Save products you want to come back to.', browse: 'Explore the catalog',
    loading: 'Loading saved products…', error: 'Could not load saved products.',
    retry: 'Try again', unavailable: 'A saved product is no longer listed.', removed: 'Removed from your wishlist.',
    preview: 'Preview only',
  },
  ar: {
    title: 'المفضلة', add: 'احفظ في المفضلة', remove: 'أزل من المفضلة', added: 'تمت الإضافة إلى المفضلة.',
    updateError: 'تعذّر تحديث المفضلة. حاول مرة أخرى.', close: 'أغلق المفضلة',
    empty: 'قائمة المفضلة فارغة.', emptyHint: 'احفظ المنتجات التي تود الرجوع إليها.', browse: 'تصفّح المنتجات',
    loading: 'جارٍ تحميل المنتجات المحفوظة…', error: 'تعذّر تحميل المنتجات المحفوظة.',
    retry: 'حاول مرة أخرى', unavailable: 'أحد المنتجات المحفوظة لم يعد معروضًا.', removed: 'تمت الإزالة من المفضلة.',
    preview: 'للمعاينة فقط',
  },
}

function snapshot() {
  try { return temporary ?? localStorage.getItem(key) ?? empty } catch { return temporary ?? empty }
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => { if (event.key === key || event.key === null) listener() }
  window.addEventListener(changed, listener)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(changed, listener)
    window.removeEventListener('storage', onStorage)
  }
}

function useWishlist() {
  return readWishlist(useSyncExternalStore(subscribe, snapshot, () => empty))
}

function toggle(slug: string) {
  const next = JSON.stringify(toggleWishlist(readWishlist(snapshot()), slug))
  try {
    localStorage.setItem(key, next)
    temporary = undefined
  } catch {
    temporary = next
  }
  window.dispatchEvent(new Event(changed))
  return readWishlist(next).includes(slug)
}

export function WishlistToggle({ slug, title, locale }: { slug: string; title: string; locale: Locale }) {
  const saved = useWishlist().includes(slug)
  const notify = useStoreActionToast()
  const { success, showSuccess } = useTransientSuccess()
  const label = (saved ? copy[locale].remove : copy[locale].add) + ' · ' + title
  function onToggle() {
    try {
      const added = toggle(slug)
      showSuccess()
      notify(added ? copy[locale].added : copy[locale].removed)
    } catch {
      notify(copy[locale].updateError, 'error')
    }
  }
  return <IconAction icon="heart" label={label} pressed={saved} success={success}
    className="wishlist-toggle" onClick={onToggle} />
}
export function WishlistDrawer({ locale }: { locale: Locale }) {
  const slugs = useWishlist()
  const t = copy[locale]
  const pathname = usePathname()
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const [opened, setOpened] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [results, setResults] = useState<Map<string, ListedProduct>>()
  const [requestStatus, setRequestStatus] = useState<'pending' | 'ready' | 'error'>('pending')
  const [notice, setNotice] = useState('')
  const hasItems = slugs.length > 0
  const count = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG').format(slugs.length)

  useEffect(() => { if (dialog.current?.open) void closeAnimatedDialog(dialog.current) }, [pathname])
  useEffect(() => {
    if (!opened || !hasItems) return
    const controller = new AbortController()
    fetch('/api/products', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('WISHLIST_UNAVAILABLE')
        const { items }: { items: ListedProduct[] } = await response.json()
        if (!controller.signal.aborted) {
          setResults(new Map(items.map(item => [item.product.slug, item])))
          setRequestStatus('ready')
        }
      })
      .catch(() => { if (!controller.signal.aborted) setRequestStatus('error') })
    return () => controller.abort()
  }, [opened, hasItems, attempt])

  function open() {
    const element = dialog.current
    if (!element || element.open) return
    setRequestStatus('pending')
    setAttempt(previous => previous + 1)
    setNotice('')
    showAnimatedDialog(element)
    setOpened(true)
  }

  function remove(slug: string, title: string, button: HTMLButtonElement) {
    const actions = [...(dialog.current?.querySelectorAll<HTMLButtonElement>('.wishlist-remove') ?? [])]
    const index = actions.indexOf(button)
    const next = actions[index + 1] ?? actions[index - 1] ?? closeButton.current
    next?.focus()
    toggle(slug)
    setNotice(title ? title + ' · ' + t.removed : t.removed)
  }

  function retry() {
    setRequestStatus('pending')
    setAttempt(previous => previous + 1)
  }

  function close() {
    void closeAnimatedDialog(dialog.current)
  }
  return <>
    <IconAction icon="heart" label={`${t.title} (${count})`} tooltip={t.title} variant="quiet" className="header-icon-action wishlist-nav"
      aria-haspopup="dialog" aria-controls="wishlist-drawer" badge={count} badgeClassName="header-icon-count" onClick={open} />
    <dialog ref={dialog} id="wishlist-drawer" className="bag-drawer wishlist-drawer" aria-labelledby="wishlist-heading"
      onClose={() => { if (!dialog.current?.open) setOpened(false) }}
      onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div className="bag-drawer-panel">
        <header className="bag-drawer-header"><h2 id="wishlist-heading">{t.title}</h2>
          {hasItems && results && requestStatus === 'pending' && <Spinner className="wishlist-refresh" label={t.loading} showLabel={false} />}
          <IconAction ref={closeButton} icon="close" label={t.close} className="drawer-icon-action" onClick={close} />
        </header>
        <StoreNotice className="wishlist-status">{notice}</StoreNotice>
        <div className="wishlist-content">
        {!hasItems ? <EmptyState heading="h3" title={t.empty} description={t.emptyHint} icon="heart"
          action={<Link className="button" href={pathFor(locale, '/products')} onNavigate={close}>{t.browse}</Link>} /> :
          !results && requestStatus === 'pending' ? <WishlistSkeleton label={t.loading} slugs={slugs} /> : <>
            {requestStatus === 'error' && <EmptyState variant="compact" error heading="h3" title={t.error}
              action={<Button type="button" variant="secondary" onClick={retry}>{t.retry}</Button>} />}
            {results && <ul className="wishlist-lines">{slugs.map(slug => {
                const { product, variant } = results.get(slug) ?? {}
                const title = localized(product?.title, locale)
                const image = variant?.images[0] ?? product?.images[0]
                return <li key={slug} className="wishlist-line">
                  <span className="wishlist-photo">{image ? <StoreImage src={image.url} alt="" width={76} height={80} unoptimized /> :
                    <ImagePlaceholder />}</span>
                  <div className="wishlist-item">
                    {product && variant ? <>
                      <Link prefetch={false} onNavigate={close} href={pathFor(locale, '/products/' + slug) + '?v=' + encodeURIComponent(variant.sku)}>{title}</Link>
                      <span className="wishlist-price"><strong><bdi>{money(variant.price, locale)}</bdi></strong>
                        {sale(variant) && <del><bdi>{money(variant.compareAt, locale)}</bdi></del>}</span>
                      <small>{product.previewOnly ? t.preview : ui[inStock(variant) ? 'inStock' : 'soldOut'][locale]}</small>
                    </> : <><p>{t.unavailable}</p><small><bdi>{slug}</bdi></small></>}
                  </div>
                  <IconAction icon="remove" label={t.remove + ' · ' + (title || slug)} tooltip={t.remove}
                    className="wishlist-remove" variant="destructive" onClick={event => remove(slug, title, event.currentTarget)} />
                </li>
              })}</ul>}
          </>}
        </div>
      </div>
    </dialog>
  </>
}
