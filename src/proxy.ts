import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  })

  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY

    // Safety check: If keys are missing or invalid, don't crash
    if (!supabaseUrl || !supabaseAnonKey) {
      return response
    }

    const supabase = createServerClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        cookies: {
          get(name: string) {
            return request.cookies.get(name)?.value
          },
          set(name: string, value: string, options: CookieOptions) {
            request.cookies.set({
              name,
              value,
              ...options,
            })
            response = NextResponse.next({
              request: {
                headers: request.headers,
              },
            })
            response.cookies.set({
              name,
              value,
              ...options,
            })
          },
          remove(name: string, options: CookieOptions) {
            request.cookies.set({
              name,
              value: '',
              ...options,
            })
            response = NextResponse.next({
              request: {
                headers: request.headers,
              },
            })
            response.cookies.set({
              name,
              value: '',
              ...options,
            })
          },
        },
      }
    )

    const {
      data: { session },
    } = await supabase.auth.getSession()

    const isAuthPage = request.nextUrl.pathname.startsWith('/login')
    const isAdminPage = request.nextUrl.pathname.startsWith('/admin')
    const isCasherPage = request.nextUrl.pathname.startsWith('/casher')

    if ((isAdminPage || isCasherPage) && !session) {
      return NextResponse.redirect(new URL('/login', request.url))
    }

    if (isAuthPage && session) {
      return NextResponse.redirect(new URL('/admin', request.url))
    }
  } catch (e) {
    // If anything fails (like a fetch error due to bad env vars), just skip and let the page load
    console.error('Proxy error:', e)
  }

  return response
}

export const config = {
  matcher: ['/admin/:path*', '/casher/:path*', '/login'],
}
