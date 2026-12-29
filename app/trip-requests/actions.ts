'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export type OfferState = { error?: string; success?: string }

async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Ftrip-requests')
  return supabase
}

/** Who may offer, and on what, is enforced by submit_trip_offer(). */
export async function sendOffer(_previousState: OfferState, formData: FormData): Promise<OfferState> {
  const supabase = await requireUser()
  const parsed = z.object({
    requestId: z.string().uuid(),
    price: z.string().trim().min(1, 'Enter your price.').pipe(z.coerce.number<string>('Enter your price as a number.').positive('Your price must be more than zero.').max(1_000_000)),
    message: z.string().trim().max(1000, 'Keep the message under 1,000 characters.'),
  }).safeParse({ requestId: formData.get('requestId'), price: String(formData.get('price') ?? ''), message: String(formData.get('message') ?? '') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your offer.' }
  const { error } = await supabase.rpc('submit_trip_offer', { p_request_id: parsed.data.requestId, p_price: parsed.data.price, p_message: parsed.data.message })
  if (error) return { error: error.message }
  revalidatePath('/trip-requests')
  return { success: 'Offer sent.' }
}

export async function withdrawOffer(offerId: string): Promise<OfferState> {
  if (!z.string().uuid().safeParse(offerId).success) return { error: 'That offer could not be found.' }
  const supabase = await requireUser()
  const { error } = await supabase.rpc('withdraw_trip_offer', { p_offer_id: offerId })
  if (error) return { error: error.message }
  revalidatePath('/trip-requests')
  return { success: 'Offer withdrawn.' }
}
