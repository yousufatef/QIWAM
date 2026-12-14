import type { ReactNode } from 'react'
import { cookies } from 'next/headers'
import { MotionAndSmoothScroll } from '@/components/shared/smooth-scroll'
import 'lenis/dist/lenis.css'
import '@/styles/globals.scss'

export const metadata = { robots: { index: false, follow: false } }

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const locale = (await cookies()).get('qawam.admin.locale')?.value === 'ar' ? 'ar' : 'en'
  return <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}><body className="admin-body"><MotionAndSmoothScroll>{children}</MotionAndSmoothScroll></body></html>
}
