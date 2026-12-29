'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

/** Makes a new code; badges already printed or copied stop working. */
export async function renewBadge(): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { error } = await supabase.rpc('my_badge_code', { p_renew: true })
  if (error) return { error: error.message }
  revalidatePath('/dashboard/tour-guide/badge')
  return {}
}
