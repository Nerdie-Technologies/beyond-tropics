'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({
  accountName: z.string().trim().min(2, 'Enter the name your bank shows.').max(120, 'Keep the name under 120 characters.'),
  duitnowId: z.string().trim().max(40, 'Keep the DuitNow ID under 40 characters.'),
  qrPath: z.string().max(120).nullable(),
}).refine((details) => details.duitnowId || details.qrPath, 'Add a DuitNow ID, a QR code, or both.')

export async function savePayoutDetails(input: z.infer<typeof schema>): Promise<{ error?: string }> {
  const parsed = schema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your payment details.' }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const row = { account_name: parsed.data.accountName, duitnow_id: parsed.data.duitnowId, qr_path: parsed.data.qrPath }
  const { data, error: updateError } = await supabase.from('host_payout_details').update(row).eq('host_id', user.id).select('host_id')
  const error = updateError ?? (data?.length ? null : (await supabase.from('host_payout_details').insert(row)).error)
  if (error) return { error: error.code === '42501' ? 'You can add payment details once your account is approved.' : error.message }
  revalidatePath('/dashboard', 'layout')
  return {}
}

export async function removePayoutDetails(): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: details } = await supabase.from('host_payout_details').select('qr_path').eq('host_id', user.id).maybeSingle()
  const { error } = await supabase.from('host_payout_details').delete().eq('host_id', user.id)
  if (error) return { error: error.message }
  if (details?.qr_path) await supabase.storage.from('payment-qr').remove([details.qr_path])
  revalidatePath('/dashboard', 'layout')
  return {}
}
