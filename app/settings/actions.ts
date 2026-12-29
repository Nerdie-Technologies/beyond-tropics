'use server'

import { createClient as createStatelessClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { NotificationPrefs } from '@/lib/notifications'
import { createClient } from '@/lib/supabase/server'
import { changePasswordSchema } from '@/lib/validations/auth'

export type PasswordState = { error?: string; success?: string; fieldErrors?: Record<string, string[] | undefined> }

export async function changePassword(_previousState: PasswordState, formData: FormData): Promise<PasswordState> {
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData))
  if (!parsed.success) return { fieldErrors: z.flattenError(parsed.error).fieldErrors }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fsettings')
  if (!user.email) return { error: 'This account has no email address to sign in with.' }

  // Confirm the current password without touching this browser's session.
  const verifier = createStatelessClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  )
  const { error: verifyError } = await verifier.auth.signInWithPassword({ email: user.email, password: parsed.data.currentPassword })
  if (verifyError) {
    return verifyError.code === 'invalid_credentials'
      ? { fieldErrors: { currentPassword: ['That is not your current password.'] } }
      : { error: verifyError.message }
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.newPassword,
    current_password: parsed.data.currentPassword,
  })
  if (error) {
    await verifier.auth.signOut({ scope: 'local' })
    return { error: error.code === 'reauthentication_needed' ? 'For your security, sign out, sign in again, then change your password.' : error.message }
  }

  const { error: signOutError } = await supabase.auth.signOut({ scope: 'others' })
  return { success: signOutError ? 'Password changed. Other devices could not be signed out.' : 'Password changed. Your other devices have been signed out.' }
}

const prefsSchema = z.object({ messages: z.boolean(), bookings: z.boolean(), requests: z.boolean(), renewals: z.boolean() })

export async function saveNotificationPrefs(prefs: NotificationPrefs): Promise<{ error?: string }> {
  const parsed = prefsSchema.safeParse(prefs)
  if (!parsed.success) return { error: 'Those preferences could not be read.' }

  const supabase = await createClient()
  const { error } = await supabase.auth.updateUser({ data: { notification_prefs: parsed.data } })
  if (error) return { error: error.message }
  // Preferences travel in the access token, so issue one with the new values.
  const { error: refreshError } = await supabase.auth.refreshSession()
  return refreshError ? { error: refreshError.message } : {}
}

/** Private to the guest and the hosts of trips they are on. */
export async function saveMuslimFriendly(on: boolean): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fsettings')
  const { data, error } = await supabase.from('explorers').update({ muslim_friendly: on === true }).eq('id', user.id).select('id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'Finish your guest profile first.' }
  revalidatePath('/settings')
  return {}
}
