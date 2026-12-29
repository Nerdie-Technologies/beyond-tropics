import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/lib/supabase/database.types'

let client: SupabaseClient<Database> | undefined

/**
 * Cookie-less client for data every visitor may see. It never carries a
 * session, so its results are safe to share between users with `use cache`.
 *
 * Returns null when Supabase is not configured, so a build without the
 * environment variables (such as a preview) still completes.
 */
export function getPublicSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  client ??= createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  return client
}
