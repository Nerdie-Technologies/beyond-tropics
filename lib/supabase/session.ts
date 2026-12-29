import 'server-only'
import { connection } from 'next/server'
import { cache } from 'react'
import { createClient } from '@/lib/supabase/server'
import { parseNotificationPrefs, type NotificationPrefs } from '@/lib/notifications'

export type Viewer = {
  id: string
  email: string
  /** False for accounts that only sign in through Google or Apple. */
  hasPassword: boolean
  notificationPrefs: NotificationPrefs
}

/**
 * One Supabase client per render, shared by every component on the page.
 * Waiting for a real request keeps link prefetches from querying the database.
 */
export const getSupabase = cache(async () => {
  await connection()
  return createClient()
})

/**
 * The signed-in visitor. The access token's signature is verified locally,
 * so this needs no network round trip. Use it for rendering; Server Actions
 * should keep calling `auth.getUser()` before they write.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await getSupabase()
  const { data } = await supabase.auth.getClaims()
  if (!data) return null
  const { claims } = data
  const providers: unknown = claims.app_metadata?.providers
  return {
    id: claims.sub,
    email: claims.email ?? '',
    hasPassword: !Array.isArray(providers) || providers.includes('email'),
    notificationPrefs: parseNotificationPrefs(claims.user_metadata?.notification_prefs),
  }
})

/** The visitor's profile row, read at most once per request. */
export const getViewerProfile = cache(async () => {
  const viewer = await getViewer()
  if (!viewer) return null
  const supabase = await getSupabase()
  const { data } = await supabase
    .from('profiles')
    .select('role, full_name, phone, avatar_url, avatar_path')
    .eq('id', viewer.id)
    .maybeSingle()
  return data
})

/** Whether a guide is verified or an agency approved; null for everyone else. */
export const getHostApproval = cache(async (): Promise<'approved' | 'waiting' | null> => {
  const viewer = await getViewer()
  if (!viewer) return null
  const supabase = await getSupabase()
  const [{ data: guide }, { data: agency }] = await Promise.all([
    supabase.from('tour_guides').select('verification_status').eq('id', viewer.id).maybeSingle(),
    supabase.from('agencies').select('application_status').eq('id', viewer.id).maybeSingle(),
  ])
  if (!guide && !agency) return null
  return guide?.verification_status === 'verified' || agency?.application_status === 'approved' ? 'approved' : 'waiting'
})
