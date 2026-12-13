'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ConfirmDialog } from '../shared/confirm-dialog'
import { useAdminLocale } from './navigation'

export function AdminFormGuard({ dirty }: { dirty: boolean }) {
  const locale = useAdminLocale()
  const router = useRouter()
  const [destination, setDestination] = useState<string>()
  const ar = locale === 'ar'

  useEffect(() => {
    if (!dirty) return
    function unload(event: BeforeUnloadEvent) { event.preventDefault() }
    function navigate(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = event.target instanceof Element && event.target.closest('a[href]')
      if (!(anchor instanceof HTMLAnchorElement) || anchor.target || anchor.hasAttribute('download')) return
      const url = new URL(anchor.href)
      if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return
      event.preventDefault()
      event.stopPropagation()
      setDestination(url.href)
    }
    window.addEventListener('beforeunload', unload)
    document.addEventListener('click', navigate, true)
    return () => {
      window.removeEventListener('beforeunload', unload)
      document.removeEventListener('click', navigate, true)
    }
  }, [dirty])

  return destination && <ConfirmDialog initiallyOpen dir={ar ? 'rtl' : 'ltr'}
    title={ar ? 'هل تريد تجاهل التغييرات غير المحفوظة؟' : 'Discard unsaved changes?'}
    description={ar ? 'ستفقد التغييرات التي أجريتها.' : 'Your changes will be lost.'}
    confirmLabel={ar ? 'تجاهل' : 'Discard'} cancelLabel={ar ? 'متابعة التحرير' : 'Keep editing'}
    onDismiss={() => setDestination(undefined)} onConfirm={() => router.push(destination)}>{() => null}</ConfirmDialog>
}
