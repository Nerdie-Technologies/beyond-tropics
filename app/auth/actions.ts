'use server'

import { redirect } from 'next/navigation'
import { getSiteOrigin } from '@/lib/site-origin'
import { createClient } from '@/lib/supabase/server'
import { loginSchema, signupSchema } from '@/lib/validations/auth'

export type ActionState = {
  error?: string
  fieldErrors?: Record<string, string[]>
}

export async function loginWithPassword(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  const nextValue = formData.get('next')
  const nextPath = typeof nextValue === 'string' && nextValue.startsWith('/') && !nextValue.startsWith('//')
    ? nextValue
    : '/onboarding'

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(parsed.data)

  if (error) {
    return { error: error.message }
  }

  redirect(nextPath)
}

export async function signupWithPassword(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const parsed = signupSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  })

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const supabase = await createClient()
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await getSiteOrigin()}/auth/confirm`,
    },
  })

  if (error) {
    return { error: error.message }
  }

  redirect('/auth/signup/check-email')
}

export async function resendConfirmation(
  _prevState: ActionState & { success?: string },
  formData: FormData
): Promise<ActionState & { success?: string }> {
  const parsed = loginSchema.pick({ email: true }).safeParse({ email: formData.get('email') })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  const supabase = await createClient()
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: parsed.data.email,
    options: { emailRedirectTo: `${await getSiteOrigin()}/auth/confirm` },
  })
  if (error?.code === 'over_email_send_rate_limit') return { error: 'Please wait a minute before asking for another link.' }
  // The same answer either way, so this cannot reveal who has an account.
  return { success: 'If that address is waiting to be confirmed, a new link is on its way.' }
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/auth/login')
}
