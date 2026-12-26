import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/lib/supabase/database.types'

/**
 * Supabase client for use in Server Components, Server Actions, and
 * Route Handlers. Reads/writes auth cookies via the Next.js cookie store.
 *
 * NOTE: On Next.js 15+, `cookies()` is async — change this to
 * `const cookieStore = await cookies()` if you upgrade.
 */
export function createClient() {
  const cookieStore = cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // `setAll` was called from a Server Component — safe to ignore
            // because middleware (see lib/supabase/middleware.ts) already
            // refreshes the session on every request.
          }
        },
      },
    }
  )
}
