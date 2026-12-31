import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { EMAIL_CHANGE_COOKIE } from '@/lib/account'

// Routes that don't require a signed-in user.
const PUBLIC_ROUTES = ['/', '/packages', '/free-today', '/trails', '/stories', '/directory', '/articles', '/terms', '/privacy', '/contact', '/support', '/api/search', '/auth/logout', '/account-status', '/auth/confirm', '/auth/confirmed']
const AUTH_ROUTES = ['/auth/login', '/auth/signup']

// Remembers that an account was active a moment ago, so moving between pages
// does not repeat the lookup. A new suspension reaches this redirect within
// the window; row-level security blocks the account's data access at once.
const ACTIVE_TTL_MS = 30_000
const activeUntil = new Map<string, number>()

function rememberActive(userId: string) {
  if (activeUntil.size > 5_000) activeUntil.clear()
  activeUntil.set(userId, Date.now() + ACTIVE_TTL_MS)
}

function isPublicPath(pathname: string) {
  return (
    PUBLIC_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`)) ||
    AUTH_ROUTES.some((route) => pathname.startsWith(route))
  )
}

/**
 * Refreshes the Supabase auth session on every request and redirects
 * unauthenticated users away from protected routes. Call this from the
 * root middleware.ts.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Redirects must carry any session cookies refreshed below, otherwise the
  // rotated refresh token is lost and the visitor is signed out.
  function redirectTo(pathname: string, params: Record<string, string> = {}) {
    const url = request.nextUrl.clone()
    url.pathname = pathname
    url.search = new URLSearchParams(params).toString()
    const response = NextResponse.redirect(url)
    supabaseResponse.cookies.getAll().forEach((cookie) => response.cookies.set(cookie))
    return response
  }

  // IMPORTANT: avoid writing logic between createServerClient and
  // getClaims() — it can cause hard-to-debug session refresh issues.
  // getClaims() refreshes an expired session and verifies the token locally.
  const { data } = await supabase.auth.getClaims()
  const userId = data?.claims.sub

  const { pathname, searchParams } = request.nextUrl

  // Supabase falls back to the bare site address when a link's own address is
  // not on its allow list. Finish the confirmation from there as well.
  if (pathname === '/' && (searchParams.has('code') || searchParams.has('error_code') || (searchParams.has('message') && request.cookies.has(EMAIL_CHANGE_COOKIE)))) {
    return redirectTo('/auth/confirm', Object.fromEntries(searchParams))
  }

  if (userId && pathname !== '/auth/logout' && pathname !== '/account-status' && (activeUntil.get(userId) ?? 0) < Date.now()) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('account_status')
      .eq('id', userId)
      .maybeSingle()
    if (profile?.account_status && profile.account_status !== 'active') {
      return redirectTo('/account-status', { status: profile.account_status })
    }
    if (profile) rememberActive(userId)
  }

  // The planner introduces itself to visitors. Asking for a particular guide,
  // or opening a saved trip, needs an account.
  const isPlannerIntro = pathname === '/trips' && !searchParams.has('guide')
  if (!userId && !isPublicPath(pathname) && !isPlannerIntro) {
    return redirectTo('/auth/login', { next: pathname + request.nextUrl.search })
  }

  if (userId && AUTH_ROUTES.some((route) => pathname.startsWith(route))) {
    return redirectTo('/onboarding')
  }

  return supabaseResponse
}
