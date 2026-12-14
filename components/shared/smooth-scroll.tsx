'use client'

import { useEffect } from 'react'
import Lenis from 'lenis'
import { MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'

/** Adds native-feeling smoothing to document scrolling while leaving modal and nested scroll regions in control. */
export function MotionAndSmoothScroll({ children }: { children: ReactNode }) {
  useEffect(() => {
    const lenis = new Lenis({
      autoRaf: true,
      anchors: true,
      allowNestedScroll: true,
      respectReducedMotion: true,
      stopInertiaOnNavigate: true,
      prevent: node => node instanceof HTMLElement && node.closest('dialog, [data-lenis-prevent]') !== null,
    })

    return () => lenis.destroy()
  }, [])

  return <MotionConfig reducedMotion="user">{children}</MotionConfig>
}
