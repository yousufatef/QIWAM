import { NextRequest, NextResponse } from 'next/server'

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone()
  if (url.pathname === '/ar' || url.pathname.startsWith('/ar/') ||
      url.pathname === '/_en' || url.pathname.startsWith('/_en/')) return NextResponse.next()
  url.pathname = '/_en' + (url.pathname === '/' ? '' : url.pathname)
  return NextResponse.rewrite(url)
}

export const config = { matcher: ['/((?!api(?:/|$)|admin(?:/|$)|_next(?:/|$)|.*\\..*).*)'] }
