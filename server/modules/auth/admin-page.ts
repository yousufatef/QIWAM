import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SITE } from '@/config/site'
import { session } from './service'

export const requireAdmin = cache(async () => {
  const actor = await session((await cookies()).get(SITE.cookieName)?.value)
  if (!actor) redirect('/admin/login')
  return actor
})
