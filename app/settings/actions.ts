'use server'

import { createClient as createStatelessClient } from '@supabase/supabase-js'
import { revalidatePath } from 'next/cache'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { EMAIL_CHANGE_COOKIE } from '@/lib/account'
import type { NotificationPrefs } from '@/lib/notifications'
import { getSiteOrigin } from '@/lib/site-origin'
import { createClient } from '@/lib/supabase/server'
import { changeEmailSchema, changePasswordSchema, phoneSchema } from '@/lib/validations/auth'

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

export type ContactState = { error?: string; success?: string }

/**
 * Starts an email change. Supabase sends a confirmation link to the new
 * address (and, when secure email change is on, to the current one too); the
 * address only changes once the link is opened. The link comes back through
 * /auth/confirm, which returns the person to Settings.
 */
export async function changeEmail(_previousState: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = changeEmailSchema.safeParse({ email: formData.get('email') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Enter a valid email address.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fsettings')
  const email = parsed.data.email
  if (email === user.email?.toLowerCase()) return { error: 'That is already your email address.' }

  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: `${await getSiteOrigin()}/auth/confirm?flow=email-change` },
  )
  if (error) {
    if (error.code === 'email_exists') return { error: 'Another account already uses that email address.' }
    if (error.code === 'over_email_send_rate_limit') return { error: 'Please wait a minute before asking for another link.' }
    if (error.code === 'email_address_invalid') return { error: 'That email address cannot be used. Try another one.' }
    return { error: error.message }
  }

  const cookieStore = await cookies()
  cookieStore.set(EMAIL_CHANGE_COOKIE, '1', { httpOnly: true, sameSite: 'lax', secure: true, path: '/', maxAge: 60 * 60 * 24 })
  revalidatePath('/settings')
  return { success: `We sent a link to ${email}. Open it to confirm the change. If we also emailed your current address, open that link too. Until then you keep signing in with ${user.email}.` }
}

/** Changes the phone number on the person's profile. Nothing else on the profile can be changed here. */
export async function changePhone(_previousState: ContactState, formData: FormData): Promise<ContactState> {
  const parsed = phoneSchema.safeParse({ phone: formData.get('phone') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Enter a phone number.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fsettings')

  const { data, error } = await supabase.from('profiles').update({ phone: parsed.data.phone }).eq('id', user.id).select('id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: 'Finish signing up first, then add your phone number.' }

  for (const path of ['/settings', '/dashboard/explorer', '/dashboard/explorer/profile', '/dashboard/tour-guide/profile', '/dashboard/agency/profile']) revalidatePath(path)
  return { success: 'Phone number saved.' }
}
